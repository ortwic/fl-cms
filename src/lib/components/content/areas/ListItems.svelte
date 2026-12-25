<script lang="ts" generics="T extends CMSType">
    import { flip } from "svelte/animate";
    import type { AnyProperty, CMSType, Properties } from "../../../packages/firecms_core/types/properties.simple";
    import type { SectionType } from "../../../models/content.type";
    import type { UpdateArgs } from "../../../models/schema.type";
    import { arrayPropertyToMapProperty, defaultValueByType, isArrayProperty, isBlockSetProperty } from "../../../utils/content.helper";
    import { withKey } from "../../../utils/input.helper";
    import Loading from "../../common/ui/Loading.svelte";
    import Block from "./Block.svelte";
    import MoveButtons from "./MoveButtons.svelte";
    import TypeMenu from "./TypeMenu.svelte";
    import AnyField from "../fields/AnyField.svelte";

    interface Props {
        title?: string;
        items: T[];
        property: AnyProperty;
        disabled?: boolean;
        onchanged?: (args: UpdateArgs<T[]>) => void;
    }

    let { title = '', items, property, disabled = false, onchanged }: Props = $props();

    let addElementMenu = $state<TypeMenu>();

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

    function isTyped(item: any): item is SectionType {
        return typeof item === 'object' && 'type' in item && 'value' in item;
    }

    // `items` is never modified here: the view only shows what comes back from the store,
    // so that a change which was not saved does not look like it was.
    function addElement(event: MouseEvent) {
        if (blockSetProperties) {
            addElementMenu?.show(event);
            return;
        }
        const value = defaultValueByType(repeatProperty as AnyProperty) as T;
        changed([...items, typeof value === 'object' ? { ...value, __id: Date.now() } as T : value]);
    }

    function addBlock(type: string) {
        const value = defaultValueByType(resolveProperty({ type, value: null }));
        changed([...items, { type, value, __id: Date.now() } as unknown as T]);
    }

    /** `data` is the complete new value of the element, it replaces the old one. */
    function updateElement(data: T, index: number, type?: string) {
        if (items) {
            const element = type && blockSetProperties ? { type, value: data } : keepId(items[index], data);
            changed(items.toSpliced(index, 1, element as T));
        }
    }

    // the JSON editor can report a map without the `__id` that the animation needs
    function keepId(old: any, value: any) {
        return old?.__id !== undefined && typeof value === 'object' && !Array.isArray(value)
            ? { ...value, __id: old.__id }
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


<Loading isLoading={!items} title={title}>
    <div class="x-flex">
        <!-- Using a key-value map here is a bad configuration. A key-value map is already dynamic, so need for an array. -->
        {#each withKey(items) as { item, key }, i (key)}
        {@const block = isTyped(item) ? item : undefined}
        {@const name = block?.type ?? `#${i + 1}`}
        <div class="card" animate:flip={{ duration: 300 }}>
            <Block title={title || name}>
                {#snippet commands()}
                <div>
                    <MoveButtons {disabled} onmove={(offset) => swap(i, i + offset)} />
                    <button title="Remove" class="icon clear" {disabled} onclick={() => removeElement(i)}>
                        <i class="bx bx-x"></i>
                    </button>
                </div>
                {/snippet}
                <AnyField {name} placeholder={name} property={resolveProperty(item) || {}}
                    value={block ? block.value : item} onchanged={(value) => updateElement(value, i, block?.type)} />
            </Block>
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

<TypeMenu bind:this={addElementMenu} title="Add a new element" {disabled}
    types={Object.keys(arrayPropertyToMapProperty(property))} onselect={addBlock} />

<style>
    .card.new {
        margin: 1em;
        border: 0;
    }
</style>