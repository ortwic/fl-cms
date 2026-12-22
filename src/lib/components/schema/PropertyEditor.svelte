<script lang="ts">
    import { untrack } from 'svelte';
    import type { EnumValues, PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import { checkKey, formatValues, newProperty, parseValues, switchableTypes } from '../../schema/property-snippets';
    import type { EditedProperty, SnippetDataType } from '../../schema/property-snippets.type';
    import { preventDefault } from '../../utils/event.helper';
    import Expand from '../ui/Expand.svelte';
    import Input from '../ui/Input.svelte';
    import Select from '../ui/Select.svelte';
    import Switch from '../ui/Switch.svelte';
    import TagEditor from '../ui/TagEditor.svelte';
    import Toolbar from '../ui/Toolbar.svelte';

    interface Props {
        /** The data type to start with. Types of the same group can be switched in the dialog (`switchableTypes`). */
        dataType: SnippetDataType;
        /** Names of the properties above the level the property goes to, shown in the heading. */
        breadcrumb: string[];
        /** Properties that exist on the target level already. */
        siblings: PropertyRecord;
        /** Edits an existing property instead of adding one: its key and its settings as they are now. */
        existing?: EditedProperty;
        /** No key field, for a property that has no key of its own. */
        hideKey?: boolean;
        onsave?: (key: string, property: Record<string, any>) => void;
        /** The Remove button is only offered if this is set. */
        onremove?: () => void;
        onclose?: () => void;
    }

    let { dataType: initialType, breadcrumb, siblings, existing, hideKey = false, onsave, onremove, onclose }: Props = $props();

    // TODO extract those resources to separate files
    const descriptions: Record<SnippetDataType, string> = {
        string: 'Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values.',
        number: 'A number.',
        boolean: 'A yes/no value, shown as a toggle switch.',
        date: 'A date, or a date with time. It can be set automatically when the entry is created or updated, e.g. for created and updated timestamps.',
        url: 'A web address, stored as text. Shown as a link, or as a preview of an image, video or audio.',
        file: 'A file in Cloud Storage, chosen in the media browser. Stores its path, or its download URL if "Store URL" is set.',
        reference: 'A link to a document of another collection.',
        array: 'A list of values that all have the same type. For different types in one list use set.',
        map: 'A nested object with its own, fixed properties. For arbitrary keys use dict.',
        dict: 'Key-value pairs with arbitrary keys, shown as a table. Unlike a map, it has no fixed properties.',
        set: 'A list of typed blocks. Every entry has a type and a value, so different kinds of content can be mixed in any order, e.g. text and images in a blog post.',
    };
    /** Settings that stay when the data type is switched. */
    const shared = ['name', 'order', 'description', 'columnWidth', 'readOnly', 'editable', 'hideFromCollection'];
    const preview = [
        { id: 'file', label: 'file' },
        { id: 'image', label: 'image' },
        { id: 'video', label: 'video' },
        { id: 'audio', label: 'audio' },
    ];

    let dataType = $state(untrack(() => initialType));
    const choices = untrack(() => switchableTypes(initialType));
    // the form is the property itself, a copy of the existing one when editing
    let property = $state(untrack(() => withShells(existing ? structuredClone(existing.property) : newProperty(initialType, siblings))));
    let key = $state(untrack(() => existing?.key ?? ''));

    // the levels above the new property, so it is clear where it goes: `New content > seo > string`
    const heading = $derived(`${existing ? 'Edit' : 'New'} ${[...breadcrumb, existing?.key ?? dataType].join(' > ')}`);
    const keyError = $derived(hideKey ? undefined : checkKey(key, siblings));
    const storageError = $derived(dataType === 'file' && !property.storage?.storagePath?.trim());
    const hasSpecific = $derived(['string', 'file', 'reference', 'dict', 'set'].includes(dataType));

    /** The objects the fields write into, an existing property may not have them. */
    // TODO this logic does not belong into a component. Same goes for other logic blocks too.
    function withShells(value: Record<string, any>) {
        if (initialType === 'file') {
            value.storage ??= {};
        }
        if (initialType === 'set') {
            value.oneOf ??= {};
        }
        return value;
    }

    const show = (value: unknown) => (value === undefined || value === null || Number.isNaN(value) ? '' : String(value));
    const toNumber = (text: string) => (text.trim() === '' ? undefined : Number(text));
    /** A choice that is not made is not written; `true` is the choice 'true'. */
    const toChoice = (text: string) => (text === 'true' ? true : text || undefined);

    function changeType(newType: SnippetDataType) {
        const fresh = newProperty(newType, siblings);
        for (const name of shared) {
            if (property[name] !== undefined) {
                fresh[name] = property[name];
            }
        }
        property = fresh;
        dataType = newType;
    }

    function submit() {
        if (!keyError && !storageError) {
            onsave?.(key.trim(), $state.snapshot(property));
        }
    }
</script>

{#snippet text(target: Record<string, any>, name: string, label: string, placeholder = '')}
<div class="field">
    <label for="property-{name}">{label}</label>
    <Input id="property-{name}" {placeholder} value={show(target[name])} onchanged={(value) => (target[name] = value)} />
</div>
{/snippet}

{#snippet number(target: Record<string, any>, name: string, label: string)}
<div class="field">
    <label for="property-{name}">{label}</label>
    <Input id="property-{name}" type="number" value={show(target[name])} onchanged={(value) => (target[name] = toNumber(value))} />
</div>
{/snippet}

{#snippet choice(name: string, label: string, options: EnumValues)}
<div class="field">
    <label for="property-{name}">{label}</label>
    <Select id="property-{name}" value={show(property[name])} {options} onchanged={(value) => (property[name] = toChoice(value))} />
</div>
{/snippet}

{#snippet list(label: string, labels: string[], onchange: (labels: string[]) => void)}
<div class="field wide">
    <span>{label}</span>
    <TagEditor {labels} {onchange} />
</div>
{/snippet}

{#snippet flag(target: Record<string, any>, name: string, label: string)}
<Switch value={target[name]} onchanged={(value) => (target[name] = value)}>{label}</Switch>
{/snippet}

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{heading}</span>
    {/snippet}
</Toolbar>

<form onsubmit={preventDefault(submit)}>
    <p class="description">{descriptions[dataType]}</p>

    <Expand>
        {#snippet header()}
        <span class="emphasis no-wrap center">General</span>
        {/snippet}
        <div class="fields">
            {#if choices.length > 1}
            <div class="field">
                <label for="property-type">Data type</label>
                <select id="property-type" value={dataType} onchange={(ev) => changeType(ev.currentTarget.value as SnippetDataType)}>
                    {#each choices as choice}
                    <option value={choice}>{choice}</option>
                    {/each}
                </select>
            </div>
            {/if}
            {#if !hideKey}
            <div class="field">
                <label for="property-key">Key *</label>
                <input id="property-key" type="text" bind:value={key} required />
                {#if key && keyError}
                <span class="error small">{keyError}</span>
                {/if}
            </div>
            {/if}
            {@render text(property, 'name', 'Name')}
            {@render number(property, 'order', 'Order')}
            {#if dataType === 'number'}
            {@render number(property, 'defaultValue', 'Default value')}
            {:else if dataType === 'string' || dataType === 'url'}
            {@render text(property, 'defaultValue', 'Default value')}
            {/if}
            {#if dataType === 'string'}
            <div class="field wide">
                <label for="property-enumValues">Choice of values</label>
                <Input id="property-enumValues" multiline placeholder="One per line: id or id: label"
                    value={formatValues(property.enumValues)} onchanged={(value) => (property.enumValues = parseValues(value))} />
            </div>
            {:else if dataType === 'date'}
            {@render choice('mode', 'Mode', [{ id: '', label: 'default' }, { id: 'date', label: 'date' }, { id: 'date_time', label: 'date and time' }])}
            {@render choice('autoValue', 'Set automatically', [
                { id: '', label: 'no' },
                { id: 'on_create', label: 'on create' },
                { id: 'on_update', label: 'on update' },
            ])}
            {:else if dataType === 'url'}
            {@render choice('url', 'Shown as', [{ id: 'true', label: 'link' }, ...preview])}
            {/if}
        </div>
    </Expand>

    <!-- only the complex types have settings and hints of their own -->
    {#if hasSpecific}
    <Expand>
        {#snippet header()}
        <span class="emphasis no-wrap center">Specific</span>
        {/snippet}
        <div class="fields">
            {#if dataType === 'file'}
            {@render text(property.storage, 'storagePath', 'Storage path *', 'e.g. images')}
            {@render text(property.storage, 'fileName', 'File name', 'e.g. {file}')}
            {@render list('Accepted files', property.storage.acceptedFiles ?? [], (labels) => (property.storage.acceptedFiles = labels))}
            {@render number(property.storage, 'maxSize', 'Maximum size (bytes)')}
            {@render choice('preview', 'Preview', preview)}
            {:else if dataType === 'reference'}
            {@render text(property, 'path', 'Collection path', 'e.g. authors')}
            {@render list('Preview properties', property.previewProperties ?? [], (labels) => (property.previewProperties = labels))}
            {:else if dataType === 'dict'}
            {@render list('Column names (empty for one value per key)', Array.isArray(property.keyValue) ? property.keyValue : [],
                (labels) => (property.keyValue = labels.length ? labels : true))}
            {:else if dataType === 'set'}
            {@render text(property.oneOf, 'typeField', 'Name of the type field', 'type')}
            {@render text(property.oneOf, 'valueField', 'Name of the value field', 'value')}
            {/if}
        </div>
        {#if dataType === 'string'}
        <div class="flags">
            {@render flag(property, 'multiline', 'Multiline')}
            {@render flag(property, 'markdown', 'Markdown')}
        </div>
        {/if}
    </Expand>
    {/if}

    <Expand open={false}>
        {#snippet header()}
        <span class="emphasis no-wrap center">Advanced</span>
        {/snippet}
        <div class="fields">
            <div class="field wide">
                <label for="property-description">Description</label>
                <Input id="property-description" multiline value={show(property.description)}
                    onchanged={(value) => (property.description = value)} />
            </div>
            {@render number(property, 'columnWidth', 'Column width (px)')}
        </div>
        <div class="flags">
            {#if dataType === 'string'}
            {@render flag(property, 'previewAsTag', 'Show as tag')}
            {/if}
            {#if ['string', 'number', 'date'].includes(dataType)}
            {@render flag(property, 'clearable', 'Clearable')}
            {/if}
            {#if dataType === 'boolean'}
            {@render flag(property, 'defaultValue', 'On by default')}
            {:else if dataType === 'url'}
            {@render flag(property, 'email', 'Email address')}
            {:else if dataType === 'file'}
            {@render flag(property.storage, 'storeUrl', 'Store URL')}
            {:else if dataType === 'map'}
            {@render flag(property, 'spreadChildren', 'Children as columns')}
            {@render flag(property, 'pickOnlySomeKeys', 'Pick only some keys')}
            {/if}
            {#if ['array', 'map', 'dict', 'set'].includes(dataType)}
            {@render flag(property, 'expanded', 'Initially expanded')}
            {/if}
            {@render flag(property, 'readOnly', 'Read only')}
            {@render flag(property, 'editable', 'Editable')}
            {@render flag(property, 'hideFromCollection', 'Hide from table')}
        </div>
    </Expand>

    {#if storageError}
    <span class="error small">The storage path is required</span>
    {/if}
    <div class="footer x-flex">
        {#if onremove}
        <button type="button" title="Remove" class="btn clear" onclick={() => onremove?.()}>
            <i class="bx bx-trash"></i>
            Remove
        </button>
        {:else}
        <span></span>
        {/if}
        <span></span>
        <button type="submit" title="Apply" class="btn clear" disabled={!!keyError || storageError}>
            <i class="bx bx-check hl"></i>
            Apply
        </button>
        <button type="button" title="Cancel" class="btn clear" onclick={() => onclose?.()}>
            <i class="bx bx-x"></i>
            Cancel
        </button>
    </div>
</form>

<style>
    form {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        padding: 0 0.4rem;
    }

    p {
        margin: 0;
    }

    /* the columns follow the width of the dialog, so a phone gets one and a desktop up to three */
    .fields,
    .flags {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
        gap: 0.6rem 1rem;
        padding: 0.6rem 0.4rem;
    }

    .flags {
        gap: 0.4rem 1rem;
    }

    @container (min-width: 24rem) {
        .wide {
            grid-column: span 2;
        }
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .field :global(:is(input, select, textarea)) {
        width: 100%;
        box-sizing: border-box;
    }

    .error {
        color: var(--color-hl);
    }

    .footer {
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        gap: 0.6rem;
        margin-top: 0.8rem;
    }
</style>
