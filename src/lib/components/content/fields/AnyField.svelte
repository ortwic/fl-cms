<script lang="ts">
    import { untrack } from 'svelte';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { sortByOrder } from '../../../utils/content.helper';
    import { currentClientUser$ } from '../../../stores/app.store';
    import Expand from '../../common/ui/Expand.svelte';
    import MarkdownEditor from '../../common/ui/MarkdownEditor.svelte';
    import Input from '../../common/ui/Input.svelte';
    import CodeEditor from '../../common/ui/CodeEditor.svelte';
    import Select from '../../common/ui/Select.svelte';
    import ImageSelect from './ImageSelect.svelte';
    import { getNestingDepth, setNestingDepth, startsOpen } from '../../../utils/nesting';
    import FileSelect from './FileSelect.svelte';
    import UrlPreview from '../../common/ui/UrlPreview.svelte';
    import DictTable from './DictTable.svelte';
    import ListItems from '../areas/ListItems.svelte';
    import MapItems from '../areas/MapItems.svelte';
    import TagEditor from '../../common/ui/TagEditor.svelte';
    import ReferenceSelect from './ReferenceSelect.svelte';
    import { formatGeoPoint, parseGeoPoint } from '../../../utils/firestore-values';
    import { showError } from '../../../stores/notification.store';
    import { toPreview } from '../../../utils/string.helper';
    import { toStoredChoice, toStoredDate, toStoredNumber, inputKind, toDateInputValue } from '../../../utils/property-type';

    /** The input for one value, chosen by the schema. It has no label and reports the complete new value. */
    interface Props {
        name: string;
        property: AnyProperty;
        value: any;
        placeholder?: string;
        /** Set by a locked parent, its fields are locked as well. */
        disabled?: boolean;
        onchanged?: (value: any, merge: boolean) => void;
    }

    let { name, property, value, placeholder, disabled: locked = false, onchanged }: Props = $props();

    const depth = getNestingDepth();
    setNestingDepth(depth + 1);
    // decided once: a container must not collapse while it is being filled
    const isOpen = untrack(() => startsOpen(depth, property, value));

    const disabled = $derived(locked || !$currentClientUser$ || !!property.readOnly);

    const kind = $derived(inputKind(property, value));
    // only web addresses become a link, e.g. a `javascript:` address must not be executable
    const webAddress = /^https?:\/\//i;
    const link = $derived(typeof value === 'string' && webAddress.test(value) ? value : undefined);
    // the type of the property does not follow from `kind`, the template reads its options from here
    const options = $derived(property as any);

    const mapLink = (latitude: number, longitude: number) =>
        `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`;

    // a rejected input must disappear again, although the value stays the same
    let rejections = $state(0);

    function changedTags(tags: string[]) {
        const isNumberList = options.of.dataType === 'number';
        const next = isNumberList ? tags.map(Number) : tags;
        if (isNumberList && next.some(Number.isNaN)) {
            showError('Only numbers are allowed');
            rejections++;
        } else {
            changed(next);
        }
    }

    function changedPosition(text: string) {
        const isCleared = !text.trim();
        const position = parseGeoPoint(text);
        if (isCleared || position) {
            onchanged?.(position ?? null, true);
        } else {
            showError('Expected latitude, longitude, e.g. 37.98, 23.72');
            rejections++;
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

{#if kind === 'mismatch'}
<div>
    <Expand open={isOpen}>
        {#snippet header()}<span class="emphasis" title="Not implemented">
            Missing '{property.dataType}' for {typeof value} type
        </span>{/snippet}
        <CodeEditor {value} readOnly={disabled} onchanged={(next) => changed(next, false)} />
    </Expand>
    <Expand open={false}>
        {#snippet header()}<span class="emphasis">Details of '{property.dataType}'</span>{/snippet}
        <CodeEditor value={property} readOnly />
    </Expand>
</div>
{:else if kind === 'keyValue'}
<DictTable open={isOpen} {disabled} description={property.description} record={value} title={property.name ?? name} columns={options.keyValue}
    onupdate={(map) => changed(map, false)}
/>
{:else if kind === 'map'}
<MapItems
    {disabled}
    document={value}
    properties={options.properties && Object.fromEntries(sortByOrder(options.properties))}
    onupdate={changedProperty}
/>
{:else if kind === 'tags'}
{#key value}
    {#key rejections}
        <TagEditor labels={(value ?? []).map(String)} {disabled} onchange={changedTags} />
    {/key}
{/key}
{:else if kind === 'list'}
<ListItems {property} {disabled} items={value ?? []} onchanged={({ data }) => changed(data)} />
{:else if kind === 'markdown'}
<MarkdownEditor value={value ?? ''} {disabled} placeholder={placeholder ?? property.name} onchanged={(next) => changed(next)} />
{:else if kind === 'image'}
<ImageSelect {value} alt={name} storage={options.storage} {disabled} onchanged={(next) => changed(next)} />
{:else if kind === 'file'}
<FileSelect id={name} {placeholder} value={value ?? ''} storage={options.storage} type={options.preview} {disabled}
    onchanged={(next) => changed(next)} />
{:else if kind === 'choice'}
<Select id={name} value={String(value ?? '')} {disabled} options={options.enumValues} onchanged={(id) => changed(toStoredChoice(property, id))} />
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
{:else if kind === 'geopoint'}
<div class="geopoint">
    {#key rejections}
        <Input type="text" id={name} placeholder={placeholder ?? 'latitude, longitude'}
            value={value ? formatGeoPoint(value) : ''} {disabled} onchanged={changedPosition} />
    {/key}
    {#if value}
    <a href={mapLink(value.latitude, value.longitude)} target="_blank" rel="noopener noreferrer" title="Show on map">
        <i class="bx bx-map"></i>
    </a>
    {/if}
</div>
{:else if kind === 'reference'}
<ReferenceSelect id={name} {value} path={options.path} previewProperties={options.previewProperties} {placeholder}
    {disabled} onchanged={(next) => onchanged?.(next, true)} />
{:else if kind === 'text'}
<Input type="text" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(next) => changed(next)}
    multiline={property.dataType === 'string' && options.multiline} />
{:else if kind === 'number'}
<Input type="number" id={name} {placeholder} value={value ?? ''} {disabled} onchanged={(text) => onchanged?.(toStoredNumber(text), true)} />
{:else if kind === 'date'}
<Input type="datetime-local" id={name} value={toDateInputValue(value, name) ?? ''} disabled={disabled || !!options.autoValue}
    onchanged={(local) => onchanged?.(toStoredDate(local), true)} />
{:else}
<Expand open={isOpen} preview={toPreview(value)}>
    {#snippet header()}<span class="emphasis no-wrap center">{property.name ?? name}</span>{/snippet}
    <CodeEditor {value} readOnly={disabled} onchanged={(next) => changed(next, false)} />
</Expand>
{/if}

<style>
    .url,
    .geopoint {
        display: flex;
        align-items: center;
        gap: .5rem;
    }
</style>
