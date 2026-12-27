<script lang="ts" generics="T extends CMSType">
    import { flip } from "svelte/animate";
    import type { AnyProperty, CMSType, Properties } from "../../../packages/firecms_core/types/properties.simple";
    import { HELPER_ID, type SectionType } from "../../../models/content.type";
    import type { UpdateArgs } from "../../../models/schema.type";
    import { arrayPropertyToMapProperty, defaultValueByType, isLargeContainer } from "../../../utils/content.helper";
    import { inputKind, isArrayProperty, isBlockSetProperty, isLongText } from "../../../utils/property-type";
    import { createListKeys } from "../../../utils/list-keys";
    import Loading from "../../common/ui/Loading.svelte";
    import PopupMenu from '../../common/ui/PopupMenu.svelte';
    import Block from "./Block.svelte";
    import DictTable from "../fields/DictTable.svelte";
    import AnyField, { getNestingDepth } from "../fields/AnyField.svelte";
    import { toPreview } from "../../../utils/string.helper";

    interface Props {
        title?: string;
        items: T[];
        property: AnyProperty;
        disabled?: boolean;
        onchanged?: (args: UpdateArgs<T[]>) => void;
    }

    let { title = '', items, property, disabled = false, onchanged }: Props = $props();

    const listKeys = createListKeys();
    const isNested = getNestingDepth() > 0;
    // decided once per card: it must not collapse while it is being filled
    const openCards = new Map<number, boolean>();
    // elements added here start open, so that they can be filled in right away
    const addedIds = new Set<number>();

    let addElementMenu = $state<PopupMenu>();

    const repeatProperty = $derived(isArrayProperty(property) && property.of);
    const blockSetProperties = $derived(isBlockSetProperty(property) && property.oneOf?.properties);
    function resolveProperty(item: any): AnyProperty {
        const record = blockSetProperties as Properties<any>;
        if (isTyped(item) && record && record[item.type]) {
            return record[item.type];
        } else {
            return repeatProperty as AnyProperty;
        }
    }

    /** A map with fields of its own, a key-value map is a table and as wide as its content. */
    function isFieldMap(property: any): boolean {
        return property?.dataType === 'map' && !property.keyValue;
    }

    function isTyped(item: any): item is SectionType {
        return typeof item === 'object' && 'type' in item && 'value' in item;
    }

    // `items` is never modified here: the view only shows what comes back from the store,
    // so that a change which was not saved does not look like it was.
    function addElement(event: MouseEvent) {
        if (blockSetProperties) {
            addElementMenu?.showPopupMenu(event);
            return;
        }
        const value = defaultValueByType(repeatProperty as AnyProperty) as T;
        changed([...items, typeof value === 'object' ? { ...value, [HELPER_ID]: createAddedId() } as T : value]);
    }

    function addBlock(type: string) {
        const value = defaultValueByType(resolveProperty({ type, value: null }));
        changed([...items, { type, value, [HELPER_ID]: createAddedId() } as unknown as T]);
    }

    function createAddedId() {
        const id = Date.now();
        addedIds.add(id);
        return id;
    }

    function startsOpen(key: number, item: any): boolean {
        const value = isTyped(item) ? item.value : item;
        const open = openCards.get(key)
            ?? (!isNested || addedIds.has((item as any)?.[HELPER_ID]) || !isLargeContainer(resolveProperty(item), value));
        openCards.set(key, open);
        return open;
    }

    /** `data` is the complete new value of the element, it replaces the old one. */
    function updateElement(data: T, index: number, type?: string) {
        if (items) {
            const element = type && blockSetProperties ? { ...items[index] as SectionType, type, value: data } : keepId(items[index], data);
            changed(items.toSpliced(index, 1, element as T));
        }
    }

    // the JSON editor can report a map without the `[HELPER_ID]` that the animation needs
    function keepId(old: any, value: any) {
        return old?.[HELPER_ID] !== undefined && typeof value === 'object' && !Array.isArray(value)
            ? { ...value, [HELPER_ID]: old[HELPER_ID] }
            : value;
    }

    function removeElement(index: number) {
        if (items) {
            changed(items.toSpliced(index, 1));
        }
    }

    function swap(from: number, to: number) {
        if (items && to >= 0 && to < items.length) {
            const next = items.toSpliced(from, 1, items[to]);
            next[to] = items[from];
            changed(next);
        }
    }

    function changed(data: T[], merge = true) {
        if (data !== undefined && data !== null) {
            onchanged?.({ data, merge });
        }
    }
</script>


    {#snippet commands(i: number)}
    <div>
        <button class="icon clear" {disabled} title="Move up"
            onclick={() => swap(i, i - 1)}>
            <i class="bx bx-up-arrow"></i>
        </button>
        <button class="icon clear" {disabled} title="Move down"
            onclick={() => swap(i, i + 1)}>
            <i class="bx bx-down-arrow"></i>
        </button>
        <button title="Remove" class="icon clear" {disabled} onclick={() => removeElement(i)}>
            <i class="bx bx-x"></i>
        </button>
    </div>
{/snippet}

<Loading isLoading={!items} title={title}>
    <div class="x-flex">
        <!-- Using a key-value map here is a bad configuration. A key-value map is already dynamic, so need for an array. -->
        {#each listKeys(items) as { item, key }, i (key)}
        {@const block = isTyped(item) ? item : undefined}
        {@const name = block?.type ?? `#${i + 1}`}
        {@const itemProperty = resolveProperty(item) || {}}
        {@const value = block ? block.value : item}
        <div class="card" class:map-item={isFieldMap(resolveProperty(item))}
            class:full-row={isLongText(resolveProperty(item))} animate:flip={{ duration: 300 }}>
            {#snippet itemCommands()}{@render commands(i)}{/snippet}
            {#if inputKind(itemProperty, value) === 'keyValue'}
            <!-- the table has a header of its own, it takes the commands of the card -->
            <DictTable title={itemProperty.name ?? name} record={value as any} columns={(itemProperty as any).keyValue}
                open={startsOpen(key, item)} commands={itemCommands}
                onupdate={(map) => updateElement(map as T, i, block?.type)} />
            {:else}
            <Block title={title || name} open={startsOpen(key, item)} preview={toPreview(value)} commands={itemCommands}>
                <AnyField {name} placeholder={name} property={itemProperty}
                    {value} onchanged={(next) => updateElement(next, i, block?.type)} />
            </Block>
            {/if}
        </div>
        {/each}
        <div class="card new y-flex">
            <span></span>
            <button title="Add element" class="icon clear" {disabled} onclick={(ev) => addElement(ev)}>
                <i class="bx bx-plus"></i>
            </button>
            <span></span>
        </div>
    </div>
</Loading>

<PopupMenu bind:this={addElementMenu}>
    <div class="small popup-menu y-flex" title="Add a new element">
        <div class="center emphasis" style="margin:.4em .8em">&mdash; Add &mdash;</div>
        {#each Object.keys(arrayPropertyToMapProperty(property)) as type}
            <button class="btn" {disabled} onclick={() => addBlock(type)}>
                <span class="emphasis"> {type}</span>
            </button>
        {/each}
    </div>
</PopupMenu>

<style>
    .card {
        min-width: 0;
        max-width: 100%;
    }

    /* the fields of a map are stacked, so that the cards stand side by side */
    .map-item {
        width: 24rem;
    }

    .full-row {
        flex: 1 1 100%;
    }

    .card.new {
        margin: 1em;
        border: 0;
    }
</style>
