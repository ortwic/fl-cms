<script lang="ts">
    import { untrack } from 'svelte';
    import { getNestingDepth, startsOpen } from '../../../utils/nesting';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import Expand from '../../common/ui/Expand.svelte';
    import { toPreview } from '../../../utils/string.helper';
    import InfoIcon from '../../common/ui/InfoIcon.svelte';
    import AnyField from './AnyField.svelte';

    /** A field of a map: label and layout around the input. */
    interface Props {
        field: string;
        property: AnyProperty;
        value: any;
        disabled?: boolean;
        onupdate?: (args: UpdateArgs) => void;
    }

    let { field, property, value, disabled = false, onupdate }: Props = $props();

    const isOpen = untrack(() => startsOpen(getNestingDepth(), property, value));

    const label = $derived(property.name ?? field);

    function changed(next: unknown, merge = true) {
        onupdate?.({ data: { [field]: next }, merge });
    }
</script>

{#snippet input()}
<AnyField name={field} {property} {value} {disabled} onchanged={changed} />
{/snippet}

{#if property.dataType === 'map' && property.keyValue}
    {@render input()}
{:else if property.dataType === 'map'}
<Expand open={isOpen} preview={toPreview(value)}>
    {#snippet header()}<span><span class="emphasis no-wrap">{label}</span><InfoIcon text={property.description} /></span>{/snippet}
    {@render input()}
</Expand>
{:else}
    <div class="field">
        <span>
            <label for={field}>{label}</label>
            <InfoIcon text={property.description} />
        </span>
        {@render input()}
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
