<script lang="ts">
    import { formatValues, parseValues } from '../../schema/property-snippets';
    import type { SnippetDataType } from '../../schema/property-snippets.type';
    import Expand from '../ui/Expand.svelte';
    import Input from '../ui/Input.svelte';
    import Select from '../ui/Select.svelte';
    import Switch from '../ui/Switch.svelte';
    import TagEditor from '../ui/TagEditor.svelte';

    interface Props {
        dataType: SnippetDataType;
        /** The property that is edited, the fields write into it directly. */
        property: Record<string, any>;
    }

    let { dataType, property }: Props = $props();

    const show = (value: unknown) => (value === undefined || value === null || Number.isNaN(value) ? '' : String(value));
    const toNumber = (text: string) => (text.trim() === '' ? undefined : Number(text));
    /** A choice that is not made is not written; `true` is the choice 'true'. */
    const toChoice = (text: string) => (text === 'true' ? true : text || undefined);

    const unset = { id: '', label: 'default' };
    const preview = [
        { id: 'image', label: 'image' },
        { id: 'video', label: 'video' },
        { id: 'audio', label: 'audio' },
        { id: 'file', label: 'file' },
    ];
</script>

{#snippet text(target: Record<string, any>, key: string, label: string, placeholder = '')}
<div class="field">
    <label for="property-{key}">{label}</label>
    <Input id="property-{key}" {placeholder} value={show(target[key])} onchanged={(value) => (target[key] = value)} />
</div>
{/snippet}

{#snippet number(target: Record<string, any>, key: string, label: string)}
<div class="field">
    <label for="property-{key}">{label}</label>
    <Input id="property-{key}" type="number" value={show(target[key])} onchanged={(value) => (target[key] = toNumber(value))} />
</div>
{/snippet}

{#snippet choice(key: string, label: string, options: { id: string; label: string }[])}
<div class="field">
    <label for="property-{key}">{label}</label>
    <Select id="property-{key}" value={show(property[key])} {options} onchanged={(value) => (property[key] = toChoice(value))} />
</div>
{/snippet}

{#snippet list(label: string, labels: string[], onchange: (labels: string[]) => void)}
<div class="field wide">
    <span class="label">{label}</span>
    <TagEditor {labels} {onchange} />
</div>
{/snippet}

{#snippet flag(target: Record<string, any>, key: string, label: string)}
<Switch value={target[key]} onchanged={(value) => (target[key] = value)}>{label}</Switch>
{/snippet}

<div class="fields">
    <div class="field">
        <label for="property-name">Name</label>
        <Input id="property-name" value={show(property.name)} onchanged={(value) => (property.name = value)} />
    </div>
    {@render number(property, 'order', 'Order')}
</div>

<!-- the settings of the data type -->
{#if dataType === 'string'}
<p class="description">
    Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values.
</p>
<div class="fields">
    {@render text(property, 'defaultValue', 'Default value')}
    <div class="field wide">
        <label for="property-enumValues">Choice of values</label>
        <Input id="property-enumValues" multiline placeholder="One per line: id or id: label"
            value={formatValues(property.enumValues)} onchanged={(value) => (property.enumValues = parseValues(value))} />
    </div>
</div>
<div class="flags">
    {@render flag(property, 'multiline', 'Multiline')}
    {@render flag(property, 'markdown', 'Markdown')}
    {@render flag(property, 'previewAsTag', 'Show as tag')}
    {@render flag(property, 'clearable', 'Clearable')}
</div>
{:else if dataType === 'number'}
<p class="description">A number.</p>
<div class="fields">{@render number(property, 'defaultValue', 'Default value')}</div>
<div class="flags">{@render flag(property, 'clearable', 'Clearable')}</div>
{:else if dataType === 'boolean'}
<p class="description">A yes/no value, shown as a toggle switch.</p>
<div class="flags">{@render flag(property, 'defaultValue', 'On by default')}</div>
{:else if dataType === 'date'}
<p class="description">
    A date, or a date with time. It can be set automatically when the entry is created or updated, e.g. for created and
    updated timestamps.
</p>
<div class="fields">
    {@render choice('mode', 'Mode', [unset, { id: 'date', label: 'date' }, { id: 'date_time', label: 'date and time' }])}
    {@render choice('autoValue', 'Set automatically', [
        { id: '', label: 'no' },
        { id: 'on_create', label: 'on create' },
        { id: 'on_update', label: 'on update' },
    ])}
</div>
<div class="flags">{@render flag(property, 'clearable', 'Clearable')}</div>
{:else if dataType === 'url'}
<p class="description">A web address, stored as text. Shown as a link, or as a preview of an image, video or audio.</p>
<div class="fields">
    {@render text(property, 'defaultValue', 'Default value')}
    {@render choice('url', 'Shown as', [{ id: 'true', label: 'link' }, ...preview])}
</div>
<div class="flags">{@render flag(property, 'email', 'Email address')}</div>
{:else if dataType === 'file'}
<p class="description">
    A file in Cloud Storage, chosen in the media browser. Stores its path, or its download URL if "Store URL" is set.
</p>
<div class="fields">
    {@render text(property.storage, 'storagePath', 'Storage path *', 'e.g. images')}
    {@render text(property.storage, 'fileName', 'File name', 'e.g. {file}')}
    {@render number(property.storage, 'maxSize', 'Maximum size (bytes)')}
    {@render choice('preview', 'Preview', [{ id: '', label: 'none' }, ...preview])}
    {@render list('Accepted files', property.storage.acceptedFiles ?? [], (labels) => (property.storage.acceptedFiles = labels))}
</div>
<div class="flags">{@render flag(property.storage, 'storeUrl', 'Store URL')}</div>
{:else if dataType === 'reference'}
<p class="description">A link to a document of another collection.</p>
<div class="fields">
    {@render text(property, 'path', 'Collection path', 'e.g. authors')}
    {@render list('Preview properties', property.previewProperties ?? [], (labels) => (property.previewProperties = labels))}
</div>
{:else if dataType === 'array'}
<p class="description">A list of values that all have the same type. For different types in one list use set.</p>
<div class="flags">{@render flag(property, 'expanded', 'Initially expanded')}</div>
{:else if dataType === 'map'}
<p class="description">A nested object with its own, fixed properties. For arbitrary keys use dict.</p>
<div class="flags">
    {@render flag(property, 'spreadChildren', 'Children as columns')}
    {@render flag(property, 'pickOnlySomeKeys', 'Pick only some keys')}
    {@render flag(property, 'expanded', 'Initially expanded')}
</div>
{:else if dataType === 'dict'}
<p class="description">Key-value pairs with arbitrary keys, shown as a table. Unlike a map, it has no fixed properties.</p>
<div class="fields">
    {@render list(
        'Column names (empty for one value per key)',
        Array.isArray(property.keyValue) ? property.keyValue : [],
        (labels) => (property.keyValue = labels.length ? labels : true),
    )}
</div>
<div class="flags">{@render flag(property, 'expanded', 'Initially expanded')}</div>
{:else if dataType === 'set'}
<p class="description">
    A list of typed blocks. Every entry has a type and a value, so different kinds of content can be mixed in any order,
    e.g. text and images in a blog post.
</p>
<div class="fields">
    {@render text(property.oneOf, 'typeField', 'Name of the type field', 'type')}
    {@render text(property.oneOf, 'valueField', 'Name of the value field', 'value')}
</div>
<div class="flags">{@render flag(property, 'expanded', 'Initially expanded')}</div>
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
        {@render flag(property, 'readOnly', 'Read only')}
        {@render flag(property, 'editable', 'Editable')}
        {@render flag(property, 'hideFromCollection', 'Hide from table')}
    </div>
</Expand>

<style>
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
</style>
