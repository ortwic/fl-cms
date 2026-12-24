<script lang="ts">
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import {
        isFileType,
        isUrlProperty,
        isArrayProperty,
        isBlockSetProperty,
        mergeObject,
        sortByOrder,
    } from '../../../utils/content.helper';
    import { currentClientUser$ } from '../../../stores/app.store';
    import { timestampToIsoDate } from '../../../stores/db/firestore.helper';
    import Expand from '../../common/ui/Expand.svelte';
    import MarkdownEditor from '../../common/ui/MarkdownEditor.svelte';
    import TagEditor from '../../common/ui/TagEditor.svelte';
    import Input from '../../common/ui/Input.svelte';
    import CodeEditor from '../../common/ui/CodeEditor.svelte';
    import Select from '../../common/ui/Select.svelte';
    import ImageSelect from './ImageSelect.svelte';
    import ListItems from '../areas/ListItems.svelte';
    import DictBlock from './DictBlock.svelte';
    import MapBlock from '../areas/MapBlock.svelte';

    interface Props {
        field: string;
        property: AnyProperty;
        value: any;
        /** The value of a section: its header is the label, and changes go on as they are, without merging. */
        inBlock?: boolean;
        onupdate?: (args: UpdateArgs) => void;
    }

    let { field, property, value, inBlock = false, onupdate }: Props = $props();

    const disabled = $derived(!$currentClientUser$);

    /** Name shown inside the input of a section, which has no label. */
    const hint = $derived(inBlock ? field : undefined);

    // a detail field is always shown, a section falls back to the JSON editor if its value does not fit
    const fits = $derived(!inBlock || fitsSchema());

    function fitsSchema() {
        // `null` stays in the JSON editor: merging a text into it would split it into characters
        if (value === null || value === undefined) {
            return false;
        }
        switch (property.dataType) {
            case 'map':
                return typeof value === 'object' && !Array.isArray(value);
            case 'array':
            case 'set':
                return Array.isArray(value);
            case 'number':
                return typeof value === 'number' || typeof value === 'string';
            case 'boolean':
                return typeof value === 'boolean' || typeof value === 'string';
            case 'date':
                return true;
            default:
                return typeof value === 'string';
        }
    }

    function isoToLocal() {
        try {
            return timestampToIsoDate(value)?.slice(0, 16);
        } catch (error: any) {
            console.warn(`error parsing timestamp for field '${field}`, error.message);
        }
    }

    function update<T>(value: T, field: string, merge = true) {
        onupdate?.({ data: { [field]: value }, merge });
    }

    function updateInput(event: Event & { currentTarget: EventTarget & HTMLInputElement }, field: string) {
        onupdate?.({ data: { [field]: event.currentTarget.value }, merge: true });
    }

    function updateNested(old: object, value: object, field: string, merge: boolean) {
        if (old !== value) {
            const data = { [field]: merge ? mergeObject(old, value) : value };
            onupdate?.({ data, merge });
        }
    }
</script>

{#snippet control()}
    {#if isFileType(property, 'image')}
        <ImageSelect
            {value}
            alt={field}
            storage={property.storage}
            disabled={disabled || property.editable === false}
            onchanged={(detail) => update(detail, field)}
        />
    {:else if property.dataType === 'string' && property.enumValues != undefined}
        <Select
            id={field}
            value={value ?? ''}
            disabled={disabled || property.editable === false}
            options={property.enumValues}
            onchanged={(detail) => update(detail, field)}
        />
    {:else if isArrayProperty(property, 'string') && !inBlock}
        {#key value}
            <TagEditor
                labels={value ?? []}
                onchange={(detail) => update(detail, field)}
            />
        {/key}
    {:else if isArrayProperty(property) || isBlockSetProperty(property) || (inBlock && Array.isArray(value))}
        <ListItems
            {property}
            items={value}
            onchanged={({ data, merge }) => update(data, field, inBlock ? merge : true)}
        />
    {:else if property.dataType === 'boolean'}
        <input
            type="checkbox"
            id={field}
            disabled={disabled || property.editable === false}
            checked={value ?? false}
            oninput={(ev) => updateInput(ev, field)}
        />
    {:else if isUrlProperty(property)}
        <Input
            type="url"
            id={field}
            placeholder={hint}
            {value}
            disabled={disabled || property.editable === false}
            onchanged={(detail) => update(detail, field)}
        />
    {:else if property.dataType === 'string' || (['url', 'file', 'reference'].includes(property.dataType) && typeof value === 'string')}
        <Input
            type="text"
            id={field}
            placeholder={hint}
            multiline={property.dataType === 'string' && property.multiline}
            disabled={disabled || property.editable === false}
            value={value ?? ''}
            onchanged={(detail) => update(detail, field)}
        />
    {:else if property.dataType === 'number'}
        <Input
            type="number"
            id={field}
            disabled={disabled || property.editable === false}
            value={value ?? ''}
            onchanged={(detail) => update(detail, field)}
        />
    {:else if property.dataType === 'date'}
        <Input
            type="datetime-local"
            id={field}
            disabled={disabled || property.editable === false || !!property.autoValue}
            value={isoToLocal()}
            onchanged={(detail) => update(detail, field)}
        />
    {:else}
        <Expand>
            {#snippet header()}<span class="emphasis no-wrap center">{property.name ?? field}</span>{/snippet}
            <CodeEditor
                {value}
                onchanged={(detail) => update(detail, field)}
            />
        </Expand>
    {/if}
{/snippet}

{#if !fits}
<Expand>
    {#snippet header()}<span class="emphasis" title="Not implemented">
        Missing '{property.dataType}' for {typeof value} type
    </span>{/snippet}
    <CodeEditor {value} onchanged={(detail) => update(detail, field, false)} />
</Expand>
<Expand open={false}>
    {#snippet header()}<span class="emphasis">Details of '{property.dataType}'</span>{/snippet}
    <CodeEditor value={property} />
</Expand>
{:else if property.dataType === 'map' && property.keyValue}
<DictBlock record={value} title={property.name ?? field} columns={property.keyValue}
    onupdate={(map) => update(map, field, false)}
/>
{:else if property.dataType === 'map' && inBlock}
<MapBlock
    document={value}
    properties={Object.fromEntries(sortByOrder(property.properties as Record<string, AnyProperty>))}
    onupdate={({ data, merge }) => update(data, field, merge)}
/>
{:else if property.dataType === 'map'}
<Expand>
    {#snippet header()}
    <span class="emphasis no-wrap center">{property.name ?? field}</span>
    {/snippet}
    <div class="input">
        <MapBlock
            document={value}
            properties={property.properties}
            onupdate={({ data, merge }) => updateNested(value, data, field, merge)}
        />
    </div>
</Expand>
{:else if property.dataType === 'string' && property.markdown === true}
    {#if !inBlock}
        <label for="{field}">{property.name ?? field}</label>
    {/if}
    <MarkdownEditor
        value={value ?? ''}
        disabled={disabled || property.editable === false}
        placeholder={hint ?? property.name}
        onchanged={(detail) => update(detail, field)}
    />
{:else if inBlock}
    {@render control()}
{:else}
    <div class="grid">
        <label for={field}>{property.name ?? field}</label>
        {@render control()}
    </div>
{/if}

<style>
    .grid {
        width: 30em;
        display: grid;
        grid-template-columns: 1fr 2fr;
        gap: 1rem;
    }
</style>
