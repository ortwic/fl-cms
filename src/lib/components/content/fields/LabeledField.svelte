<script lang="ts">
    import { untrack } from 'svelte';
    import { isLargeContainer } from '../../../utils/content.helper';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { isArrayProperty } from '../../../utils/property-type';
    import Expand from '../../common/ui/Expand.svelte';
    import TagEditor from '../../common/ui/TagEditor.svelte';
    import { toPreview } from '../../../utils/string.helper';
    import AnyField, { getNestingDepth } from './AnyField.svelte';

    /** A field of a map: label and layout around the input. */
    interface Props {
        field: string;
        property: AnyProperty;
        value: any;
        onupdate?: (args: UpdateArgs) => void;
    }

    let { field, property, value, onupdate }: Props = $props();

    const isOpen = untrack(() => getNestingDepth() === 0 || !isLargeContainer(property, value));

    const label = $derived(property.name ?? field);

    // text lists are tags here, in sections they are cards
    const isTagList = $derived(isArrayProperty(property, 'string') && (value === undefined || value === null || Array.isArray(value)));

    function changed(next: unknown, merge = true) {
        onupdate?.({ data: { [field]: next }, merge });
    }
</script>

{#snippet input()}
<AnyField name={field} {property} {value} onchanged={changed} />
{/snippet}

{#if property.dataType === 'map' && property.keyValue}
    {@render input()}
{:else if property.dataType === 'map'}
<Expand open={isOpen} preview={toPreview(value)}>
    {#snippet header()}<span class="emphasis no-wrap">{label}</span>{/snippet}
    {@render input()}
</Expand>
{:else}
    <div class="field">
        <label for={field}>{label}</label>
        {#if isTagList}
            {#key value}
                <TagEditor labels={value ?? []} onchange={(tags) => changed(tags)} />
            {/key}
        {:else}
            {@render input()}
        {/if}
    </div>
{/if}

<style>
    .field {
        display: flex;
        flex-direction: column;
        align-items: start;
        gap: .3rem;
    }

    .field > :global(div) {
        width: 100%;
    }
</style>
