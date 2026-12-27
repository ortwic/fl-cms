<script module lang="ts">
    import { getContext, setContext } from 'svelte';

    const NESTING_DEPTH = Symbol('nesting depth');

    /** The number of values around the current place, large containers within a value start collapsed. */
    export const getNestingDepth = (): number => getContext<number>(NESTING_DEPTH) ?? 0;
</script>

<script lang="ts">
    import { untrack } from 'svelte';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { isLargeContainer, sortByOrder } from '../../../utils/content.helper';
    import { currentClientUser$ } from '../../../stores/app.store';
    import Expand from '../../common/ui/Expand.svelte';
    import MarkdownEditor from '../../common/ui/MarkdownEditor.svelte';
    import Input from '../../common/ui/Input.svelte';
    import CodeEditor from '../../common/ui/CodeEditor.svelte';
    import Select from '../../common/ui/Select.svelte';
    import ImageSelect from './ImageSelect.svelte';
    import FileSelect from './FileSelect.svelte';
    import UrlPreview from '../../common/ui/UrlPreview.svelte';
    import DictTable from './DictTable.svelte';
    import ListItems from '../areas/ListItems.svelte';
    import MapItems from '../areas/MapItems.svelte';
    import { toPreview } from '../../../utils/string.helper';
    import { inputKind, toDateInputValue } from '../../../utils/property-type';

    /** The input for one value, chosen by the schema. It has no label and reports the complete new value. */
    interface Props {
        name: string;
        property: AnyProperty;
        value: any;
        placeholder?: string;
        onchanged?: (value: any, merge: boolean) => void;
    }

    let { name, property, value, placeholder, onchanged }: Props = $props();

    const depth = getNestingDepth();
    setContext(NESTING_DEPTH, depth + 1);
    // decided once: a container must not collapse while it is being filled
    const startsOpen = untrack(() => depth === 0 || !isLargeContainer(property, value));

    const disabled = $derived(!$currentClientUser$ || property.editable === false);

    const kind = $derived(inputKind(property, value));
    // only web addresses become a link, e.g. a `javascript:` address must not be executable
    const webAddress = /^https?:\/\//i;
    const link = $derived(typeof value === 'string' && webAddress.test(value) ? value : undefined);
    // the type of the property does not follow from `kind`, the template reads its options from here
    const options = $derived(property as any);

    function changed(next: unknown, merge = true) {
        if (next !== undefined && next !== null) {
            onchanged?.(next, merge);
        }
    }

    // an input reports text, the stored value keeps the type of the property; a cleared field is `null`
    function changedNumber(text: string) {
        onchanged?.(text === '' ? null : Number(text), true);
    }

    // dates are stored as ISO text in UTC, so that they stay readable, e.g. in an export
    function changedDate(local: string) {
        onchanged?.(local === '' ? null : new Date(local).toISOString(), true);
    }

    function changedChoice(id: string) {
        changed(property.dataType === 'number' ? Number(id) : id);
    }

    /** A map reports its complete value: the changed property replaces the old one, the others are kept. */
    function changedProperty({ data, merge = true }: UpdateArgs) {
        changed({ ...value, ...(data as object) }, merge);
    }
</script>

{#if kind === 'mismatch'}
<div>
    <Expand open={startsOpen}>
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
{:else if kind === 'keyValue'}
<DictTable open={startsOpen} record={value} title={property.name ?? name} columns={options.keyValue}
    onupdate={(map) => changed(map, false)}
/>
{:else if kind === 'map'}
<MapItems
    document={value}
    properties={options.properties && Object.fromEntries(sortByOrder(options.properties))}
    onupdate={changedProperty}
/>
{:else if kind === 'list'}
<ListItems {property} items={value ?? []} onchanged={({ data }) => changed(data)} />
{:else if kind === 'markdown'}
<MarkdownEditor value={value ?? ''} {disabled} placeholder={placeholder ?? property.name} onchanged={(next) => changed(next)} />
{:else if kind === 'image'}
<ImageSelect {value} alt={name} storage={options.storage} {disabled} onchanged={(next) => changed(next)} />
{:else if kind === 'file'}
<FileSelect id={name} {placeholder} value={value ?? ''} storage={options.storage} type={options.preview} {disabled}
    onchanged={(next) => changed(next)} />
{:else if kind === 'choice'}
<Select id={name} value={String(value ?? '')} {disabled} options={options.enumValues} onchanged={changedChoice} />
{:else if kind === 'checkbox'}
<input type="checkbox" id={name} {disabled} checked={value ?? false}
    oninput={(event) => changed(event.currentTarget.checked)} />
{:else if kind === 'url'}
<div>
    <div class="url">
        <Input type="url" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)} />
        {#if link}
        <a href={link} target="_blank" rel="noopener noreferrer" title="Open link"><i class="bx bx-link-external"></i></a>
        {/if}
    </div>
    {#if link}
    <UrlPreview url={link} type={typeof options.url === 'string' ? options.url : undefined} />
    {/if}
</div>
{:else if kind === 'text'}
<Input type="text" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)}
    multiline={property.dataType === 'string' && options.multiline} />
{:else if kind === 'number'}
<Input type="number" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={changedNumber} />
{:else if kind === 'date'}
<Input type="datetime-local" id={name} value={toDateInputValue(value, name) ?? ''} disabled={disabled || !!options.autoValue}
    onchanged={changedDate} />
{:else}
<Expand open={startsOpen} preview={toPreview(value)}>
    {#snippet header()}<span class="emphasis no-wrap center">{property.name ?? name}</span>{/snippet}
    <CodeEditor {value} onchanged={(next) => changed(next, false)} />
</Expand>
{/if}

<style>
    .url {
        display: flex;
        align-items: center;
        gap: .5rem;
    }
</style>
