<script lang="ts">
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import {
        isFileType,
        isUrlProperty,
        isArrayProperty,
        isBlockSetProperty,
        sortByOrder,
    } from '../../../utils/content.helper';
    import { currentClientUser$ } from '../../../stores/app.store';
    import { timestampToIsoDate } from '../../../stores/db/firestore.helper';
    import Expand from '../../common/ui/Expand.svelte';
    import MarkdownEditor from '../../common/ui/MarkdownEditor.svelte';
    import Input from '../../common/ui/Input.svelte';
    import CodeEditor from '../../common/ui/CodeEditor.svelte';
    import Select from '../../common/ui/Select.svelte';
    import ImageSelect from './ImageSelect.svelte';
    import DictTable from './DictTable.svelte';
    import ListItems from '../areas/ListItems.svelte';
    import MapItems from '../areas/MapItems.svelte';

    /** The input for one value, chosen by the schema. It has no label and reports the complete new value. */
    interface Props {
        name: string;
        property: AnyProperty;
        value: any;
        placeholder?: string;
        onchanged?: (value: any, merge: boolean) => void;
    }

    let { name, property, value, placeholder, onchanged }: Props = $props();

    const disabled = $derived(!$currentClientUser$ || property.editable === false);

    /** A value that does not fit the schema goes to the JSON editor. A missing value fits every type. */
    function fitsSchema() {
        if (value === null || value === undefined) {
            return true;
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
            case 'string':
            case 'url':
                return typeof value === 'string';
            default:
                return true;
        }
    }

    function isoToLocal() {
        try {
            return timestampToIsoDate(value)?.slice(0, 16);
        } catch (error: any) {
            console.warn(`error parsing timestamp for field '${name}`, error.message);
        }
    }

    function changed(next: unknown, merge = true) {
        if (next !== undefined && next !== null) {
            onchanged?.(next, merge);
        }
    }

    /** A map reports its complete value: the changed property replaces the old one, the others are kept. */
    function changedProperty({ data, merge = true }: UpdateArgs) {
        changed({ ...value, ...(data as object) }, merge);
    }
</script>

{#if !fitsSchema()}
<div>
    <Expand>
        {#snippet header()}<span class="emphasis" title="Not implemented">
            Missing '{property.dataType}' for {typeof value} type
        </span>{/snippet}
        <CodeEditor {value} onchanged={(next) => changed(next, false)} />
    </Expand>
    <Expand open={false}>
        {#snippet header()}<span class="emphasis">Details of '{property.dataType}'</span>{/snippet}
        <CodeEditor value={property} />
    </Expand>
</div>
{:else if property.dataType === 'map' && property.keyValue}
<DictTable record={value} title={property.name ?? name} columns={property.keyValue}
    onupdate={(map) => changed(map, false)}
/>
{:else if property.dataType === 'map'}
<MapItems
    document={value}
    properties={property.properties && Object.fromEntries(sortByOrder(property.properties as Record<string, AnyProperty>))}
    onupdate={changedProperty}
/>
{:else if isArrayProperty(property) || isBlockSetProperty(property) || Array.isArray(value)}
<ListItems {property} items={value} onchanged={({ data }) => changed(data)} />
{:else if property.dataType === 'string' && property.markdown === true}
<MarkdownEditor value={value ?? ''} {disabled} placeholder={placeholder ?? property.name} onchanged={(next) => changed(next)} />
{:else if isFileType(property, 'image')}
<ImageSelect {value} alt={name} storage={property.storage} {disabled} onchanged={(next) => changed(next)} />
{:else if property.dataType === 'string' && property.enumValues != undefined}
<Select id={name} value={value ?? ''} {disabled} options={property.enumValues} onchanged={(next) => changed(next)} />
{:else if property.dataType === 'boolean'}
<input type="checkbox" id={name} {disabled} checked={value ?? false}
    oninput={(event) => changed(event.currentTarget.checked)} />
{:else if isUrlProperty(property)}
<Input type="url" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)} />
{:else if property.dataType === 'string' || (['url', 'file', 'reference'].includes(property.dataType) && typeof value === 'string')}
<Input type="text" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)}
    multiline={property.dataType === 'string' && property.multiline} />
{:else if property.dataType === 'number'}
<Input type="number" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)} />
{:else if property.dataType === 'date'}
<Input type="datetime-local" id={name} value={isoToLocal() ?? ''} disabled={disabled || !!property.autoValue}
    onchanged={(next) => changed(next)} />
{:else}
<Expand>
    {#snippet header()}<span class="emphasis no-wrap center">{property.name ?? name}</span>{/snippet}
    <CodeEditor {value} onchanged={(next) => changed(next, false)} />
</Expand>
{/if}
