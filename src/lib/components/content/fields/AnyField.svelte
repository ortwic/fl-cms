<script lang="ts">
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import {
        isFileType,
        isUrlProperty,
        isArrayProperty,
        isBlockSetProperty,
        mergeObject,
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
        onupdate?: (args: UpdateArgs) => void;
    }

    let { field, property, value, onupdate }: Props = $props();

    const disabled = $derived(!$currentClientUser$);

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

{#if property.dataType === 'map' && property.keyValue}
<DictBlock record={value} title={property.name ?? field} columns={property.keyValue}
    onupdate={(map) => update(map, field, false)}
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
    <label for="{field}">{property.name ?? field}</label>
    <MarkdownEditor
        value={value ?? ''}
        {disabled}
        placeholder={property.name}
        onchanged={(detail) => update(detail, field)}
    />
{:else}
    <div class="grid">
        <label for={field}>{property.name ?? field}</label>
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
        {:else if isArrayProperty(property, 'string')}
            {#key value}
                <TagEditor
                    labels={value ?? []}
                    onchange={(detail) => update(detail, field)}
                />
            {/key}
        {:else if isArrayProperty(property) || isBlockSetProperty(property)}
            <ListItems
                {property}
                items={value}
                onchanged={({ data }) => update(data, field)}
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
                {value}
                disabled={disabled || property.editable === false}
                onchanged={(detail) => update(detail, field)}
            />
        {:else if property.dataType === 'string'}
            <Input
                type="text"
                id={field}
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
