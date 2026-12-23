<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import { switchMap } from 'rxjs';
    import { push } from '@keenmate/svelte-spa-router';
    import type { EditorHandle, PropertyEntry, TargetLevel } from '../../directives/schema-editor.type';
    import type { Properties, PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import { ARRAY_KEY } from '../../directives/schema-yaml-tree';
    import { templates } from '../../schema/predefined-collections';
    import { checkContentKey, contentAreaTemplate, createInsert, createItemInsert, createUpdate, describeTarget, detectType, readMapping, dataTypes } from '../../schema/property-snippets';
    import type { PropertyDialog, SnippetDataType } from '../../schema/property-snippets.type';
    import { CONTENT_KEY } from '../../models/content.type';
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
    let typeMenuLevel = $state.raw<TargetLevel>();
    let propertyDialog = $state.raw<PropertyDialog>();
    let offersContentArea = $state(false);

    const validateProperties = (props: unknown) => {
        const message = checkContentKey(props as PropertyRecord);
        return message ? [message] : [];
    };
    let validationMessages = $state.raw<string[]>(untrack(() => validateProperties(item.properties)));

    const withoutArray = (dataType: SnippetDataType) => dataType !== 'array' || typeMenuLevel?.path.at(-1) !== ARRAY_KEY;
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

    /** `afterKey`: the new property goes behind this entry instead of at the end of the level. */
    function openTypeMenu(path: string[], event: MouseEvent, afterKey?: string) {
        typeMenuLevel = editor?.getLevel(path, afterKey);
        if (typeMenuLevel) {
            const root = readMapping(editor!.getText(), []);
            offersContentArea = !path.length && !!root && !(CONTENT_KEY in root);
            typeMenu?.showPopupMenu(event);
        } else {
            showError(yamlError);
        }
    }

    function openNewPropertyDialog(dataType: SnippetDataType) {
        const level = typeMenuLevel;
        const siblings = level && readMapping(editor!.getText(), level.path);
        if (!level || !siblings) {
            showError(yamlError);
            return;
        }
        const dialog = { dataType, breadcrumb: describeTarget(level) };
        propertyDialog = level.path.at(-1) === ARRAY_KEY
            ? { ...dialog, save: (_, property) => insertText(createItemInsert(level, property)) }
            : { ...dialog, siblings, save: (key, property) => insertText(createInsert(level, key, property)) };
    }

    function insertContentArea() {
        if (typeMenuLevel) {
            insertText(createInsert(typeMenuLevel, CONTENT_KEY, contentAreaTemplate));
        }
    }

    function openEditPropertyDialog(path: string[], key: string | null) {
        const entry = editor?.getEntry(path, key ?? ARRAY_KEY);
        const mapping = editor && readMapping(editor.getText(), path);
        const property = mapping?.[key ?? ARRAY_KEY] as Record<string, any> | undefined;
        if (!entry || !mapping || !property) {
            showError(yamlError);
            return;
        }

        const dataType = detectType(property);
        if (!dataType) {
            showError(`The data type of '${key ?? ARRAY_KEY}' cannot be edited in the dialog, use the code`);
            return;
        }

        if (key === null) {
            propertyDialog = { 
                dataType, 
                breadcrumb: describeTarget(entry.level), 
                existing: { key: ARRAY_KEY, property },
                save: (_, property) => replaceEntry(entry, ARRAY_KEY, property) 
            };
        } else {
            const { [key]: _, ...siblings } = mapping;
            propertyDialog = {
                dataType, 
                breadcrumb: describeTarget(entry.level), 
                existing: { key, property },
                siblings,
                save: (newKey, property) => replaceEntry(entry, newKey, property),
                remove: () => editor?.insert('', entry.removeRange),
            };
        }
    }

    function insertText({ text, range }: ReturnType<typeof createInsert>) {
        editor?.insert(text, range);
    }

    function replaceEntry(entry: PropertyEntry, key: string, property: Record<string, any>) {
        editor?.insert(createUpdate(entry.level, key, property), entry.range);
    }

    function saveProperty(key: string, property: Record<string, any>) {
        propertyDialog?.save(key, property);
        propertyDialog = undefined;
    }

    function removeProperty() {
        propertyDialog?.remove?.();
        propertyDialog = undefined;
    }

    function setProperties<T>(props: T) {
        item.properties = props as Properties;
        validationMessages = validateProperties(props);
        dirty = true;
    }
</script>

<header>
    <Toolbar showNav={true}>
        <button disabled={disabled || !dirty} title="Save properties" class="icon clear" onclick={saveCollection}>
            <i class="bx bx-save hl"></i>
        </button>
        <button title="From templates" class="icon clear" onclick={(ev) => templateMenu?.showPopupMenu(ev)}
            disabled={!!Object.keys(properties).length} >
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
        onready={(handle) => {
            editor = handle;
            handle.focus();
        }}
        widgets={{ 
            onAdd: openTypeMenu, 
            onEdit: openEditPropertyDialog,
        }} />
</div>

<div class="validation">
    <Expand open={!!validationMessages.length}>
        {#snippet header()}<span class="emphasis">Validation output</span>{/snippet}
        <textarea readonly>{validationMessages.join('\n')}</textarea>
    </Expand>
</div>

<Modal open={!!propertyDialog} width="min(40rem, 92vw)" onclose={() => propertyDialog = undefined}>
    {#if propertyDialog}
    <PropertyEditor dataType={propertyDialog.dataType} breadcrumb={propertyDialog.breadcrumb} siblings={propertyDialog.siblings}
        existing={propertyDialog.existing} onsave={saveProperty}
        onremove={propertyDialog.remove && removeProperty}
        onclose={() => propertyDialog = undefined} />
    {/if}
</Modal>

<PopupMenu bind:this={typeMenu}>
    <div class="small popup-menu y-flex">
        {#if offersContentArea}
            <button class="btn" onclick={insertContentArea}>
                <span class="emphasis"><i class="bx bxs-star hl"></i> Content area</span>
                <br><small>Main text as blocks</small>
            </button>
            <hr>
        {/if}
        <div class="center emphasis" style="margin:.4em .8em">&mdash; {typeMenuLevel?.path.at(-1) === ARRAY_KEY ? 'Item type' : 'Add property'} &mdash;</div>
        {#each dataTypes.filter(withoutArray) as dataType}
            <button class="btn" onclick={() => openNewPropertyDialog(dataType)}>
                <span class="emphasis"> {dataType}</span>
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