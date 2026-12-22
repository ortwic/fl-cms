<script lang="ts">
    import { untrack, type ComponentProps, type Snippet } from 'svelte';
    import { switchMap } from 'rxjs';
    import { push } from '@keenmate/svelte-spa-router';
    import yaml from 'js-yaml';
    import type { EditorHandle, PropertyEntry, TargetLevel } from '../../directives/schema-editor.type';
    import type { Properties } from '../../packages/firecms_core/types/properties.simple';
    import { templates } from '../../schema/predefined-collections';
    import { createEntryInsert, createEntryUpdate, createPropertySnippets, newProperty, typeGroups } from '../../schema/property-snippets';
    import type { SnippetDataType } from '../../schema/property-snippets.type';
    import type { Collection, Entity } from '../../models/schema.type';
    import { currentClientUser$ } from '../../stores/app.store';
    import { createSchemaStore, createDocumentStore } from '../../stores/db/firestore.helper';
    import { showError, showInfo } from '../../stores/notification.store';
    import Expand from '../ui/Expand.svelte';
    import PopupMenu from '../ui/PopupMenu.svelte';
    import Toolbar from '../ui/Toolbar.svelte';
    import CodeEditor from '../ui/CodeEditor.svelte';
    import Breadcrumb from '../ui/Breadcrumb.svelte';
    import Modal from '../ui/Modal.svelte';
    import PropertyEditor from './PropertyEditor.svelte';

    // TODO this auto generated schema is yet too complex for codemirror-json-schema lib to interpret!
    // import schema from '../../schema/generated/property-record.schema.json';
    import schema from '../../schema/generated/property-claude-ai.schema.json';

    interface Props {
        item: Collection;
        commands?: Snippet;
    }

    let { item, commands }: Props = $props();

    let dirty = $state(false);
    // raw: handed over to CodeMirror and Firebase, which must not get proxies
    let properties = $state.raw(untrack(() => item.properties || {}));
    let templateMenu = $state<PopupMenu>();
    let typeMenu = $state<PopupMenu>();
    // raw: the handle belongs to CodeMirror
    let editor = $state.raw<EditorHandle>();
    // the level the add bar that opened the type menu belongs to
    let typeMenuLevel: TargetLevel | undefined;
    // the array whose empty item the type menu is for, `undefined` for a new property
    let typeMenuItem = $state<string[]>();
    // a new property (no `entry`) or an existing one that is edited
    // what the dialog shows (`dataType`, `siblings`, `existing`) plus where its result goes
    let propertyDialog = $state.raw<
        Pick<ComponentProps<typeof PropertyEditor>, 'dataType' | 'siblings' | 'existing'> & {
            level: TargetLevel;
            entry?: PropertyEntry;
        }
    >();
    const snippets = createPropertySnippets();
    let validationMessages = $state.raw<string[]>([]);

    const disabled = $derived(!$currentClientUser$);

    const schemaStore$ = createSchemaStore();
    const service = createDocumentStore(untrack(() => item.path));
    const documents = service.pipe(switchMap(s => s.getDocuments()));

    async function saveCollection() {
        try {
            await $schemaStore$.updateProperties(item);
            showInfo(`${item.path} saved`);
            dirty = false;
            if (window.history.length) {
                window.history.back();
            }
        } catch (error) {
            showError(`${error}`);
        }
    }
        
    async function appendInferredPropsFromData(documents: Entity[]) {
        const { buildEntityProperties } = await import('../../schema/inference.helper');
        properties = {
            ...item.properties,
            ...await buildEntityProperties(documents)
        };
        item.properties = properties;
    }

    function loadTemplate(key: string) {
        properties = templates[key].properties;
        item.properties = properties;
        dirty = true;
    }

    const yamlError = 'The YAML has errors, fix them before editing properties';

    function openTypeMenu(path: string[], event: MouseEvent) {
        typeMenuItem = undefined;
        typeMenuLevel = editor?.getLevel(path);
        if (typeMenuLevel) {
            typeMenu?.showPopupMenu(event);
        } else {
            showError(yamlError);
        }
    }

    function openItemTypeMenu(path: string[], event: MouseEvent) {
        typeMenuItem = path;
        typeMenu?.showPopupMenu(event);
    }

    /** The item (`of:`) of an array has its entry already, the dialog fills it. */
    function openNewItemDialog(path: string[], dataType: SnippetDataType) {
        const entry = editor?.getEntry(path, 'of');
        if (!entry) {
            showError(yamlError);
            return;
        }
        propertyDialog = { dataType, level: entry.level, siblings: {}, existing: { key: 'of', property: newProperty(dataType, {}), keyFixed: true }, entry };
    }

    function openNewPropertyDialog(dataType: SnippetDataType) {
        if (typeMenuItem) {
            openNewItemDialog(typeMenuItem, dataType);
            return;
        }
        const siblings = typeMenuLevel && snippets.readSiblings(editor!.getText(), typeMenuLevel.path);
        if (!typeMenuLevel || !siblings) {
            showError(yamlError);
            return;
        }
        propertyDialog = { dataType, level: typeMenuLevel, siblings };
    }

    /** Opens the dialog for the entry `key` of the level at `path`, or for the item (`of`) of the array at `path`. */
    function openEditPropertyDialog(path: string[], key: string, isItem = false) {
        const entry = editor?.getEntry(path, key);
        const all = editor && snippets.readSiblings(editor.getText(), path);
        let property: Record<string, any> | undefined;
        try {
            property = entry && (yaml.load(entry.text) as Record<string, any>)?.[key];
        } catch {
            property = undefined;
        }
        if (!entry || !all || !property) {
            showError(yamlError);
            return;
        }
        const dataType = snippets.detectType(property);
        if (!dataType) {
            showError(`The data type of '${key}' cannot be edited in the dialog, use the code`);
            return;
        }
        // the item has no siblings to clash with, the other settings of the array are no properties
        const { [key]: _, ...siblings } = isItem ? {} : all;
        propertyDialog = {
            dataType,
            level: entry.level,
            siblings,
            existing: { key, property, keyFixed: isItem },
            entry,
        };
    }

    function saveProperty(key: string, property: Record<string, any>) {
        if (editor && propertyDialog) {
            const { entry, level } = propertyDialog;
            if (entry) {
                editor.insert(createEntryUpdate(level, key || entry.key, property), entry.range);
            } else {
                const { text, range } = createEntryInsert(level, key, property);
                editor.insert(text, range);
            }
        }
        propertyDialog = undefined;
    }

    function removeProperty() {
        if (editor && propertyDialog?.entry) {
            editor.insert('', propertyDialog.entry.removeRange);
        }
        propertyDialog = undefined;
    }

    function setProperties<T>(props: T) {
        item.properties = props as Properties;
        validationMessages = [];
        dirty = true;
    }
</script>

<header>
    <Toolbar showNav={true}>
        <button disabled={disabled || !dirty} title="Save properties" class="icon clear" onclick={saveCollection}>
            <i class="bx bx-save hl"></i>
        </button>
        <button title="From templates" class="icon clear" onclick={(ev) => templateMenu?.showPopupMenu(ev)}>
            <i class="bx bxs-box"></i>
        </button>
        <button title="Infer from data" class="icon clear" disabled={!!item.parent} onclick={() => appendInferredPropsFromData($documents)}>
            <i class="bx bxs-magic-wand"></i>
        </button>
        {@render commands?.()}
        {#snippet title()}
        <span>
            <Breadcrumb path={item.path} rootPath="/config" onnavigate={(path) => push(`/${path}`)} />
        </span>
        {/snippet}
    </Toolbar>
</header>

<div class="input">
    <CodeEditor value={properties} {schema}
        onchanged={(detail) => setProperties(detail)}
        onerror={(detail) => validationMessages = [detail]}
        onready={(handle) => editor = handle}
        widgets={{ onAdd: openTypeMenu, onEdit: openEditPropertyDialog, onEditItem: (path) => openEditPropertyDialog(path, 'of', true), onAddItem: openItemTypeMenu }} />
</div>

<div class="validation">
    <Expand open={!!validationMessages.length}>
        {#snippet header()}<span class="emphasis">Validation output</span>{/snippet}
        <textarea readonly>{validationMessages.join('\n')}</textarea>
    </Expand>
</div>

<Modal open={!!propertyDialog} width="min(40rem, 92vw)" onclose={() => propertyDialog = undefined}>
    {#if propertyDialog}
    <PropertyEditor dataType={propertyDialog.dataType} breadcrumb={snippets.describeTarget(propertyDialog.level)} siblings={propertyDialog.siblings}
        existing={propertyDialog.existing} onsave={saveProperty} onremove={removeProperty}
        onclose={() => propertyDialog = undefined} />
    {/if}
</Modal>

<PopupMenu bind:this={typeMenu}>
    <div class="small popup-menu y-flex">
        <div class="center emphasis" style="margin:.4em .8em">&mdash; {typeMenuItem ? 'Item type' : 'Add property'} &mdash;</div>
        <!-- an array cannot hold an array -->
        {#each typeGroups.filter((group) => !typeMenuItem || group.label !== 'array') as group}
            <button class="btn" onclick={() => openNewPropertyDialog(group.types[0])}>
                <span class="emphasis"> {group.label}</span>
            </button>
        {/each}
    </div>
</PopupMenu>

<PopupMenu bind:this={templateMenu}>
    <div class="small popup-menu y-flex">
        <div class="center emphasis" style="margin:.4em .8em">&mdash; Load &mdash;</div>
        {#each Object.keys(templates) as key}
            <button class="btn" onclick={() => loadTemplate(key)}>
                <span class="emphasis"> {key}</span>
            </button>
        {/each}
    </div>
</PopupMenu>

<style lang="scss">
    .input {
        min-height: 12em;
    }

    .validation {
        position: sticky;
        left: 0;
        right: 0;
        bottom: 0;
        max-height: 30%;
        background-color: var(--color-bg-2);
        border: 1px solid var(--color-bg-0);

        textarea {
            white-space: pre;
            overflow-wrap: normal;
            width: calc(100% - 2.6em);
            min-height: 12em;
            height: 100%;
        }
    }
</style>