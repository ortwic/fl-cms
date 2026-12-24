<script lang="ts">
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { isArrayProperty } from '../../../utils/content.helper';
    import Expand from '../../common/ui/Expand.svelte';
    import TagEditor from '../../common/ui/TagEditor.svelte';
    import AnyField from './AnyField.svelte';

    /** A field of a map: label and layout around the input. */
    interface Props {
        field: string;
        property: AnyProperty;
        value: any;
        onupdate?: (args: UpdateArgs) => void;
    }

    let { field, property, value, onupdate }: Props = $props();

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
<Expand>
    {#snippet header()}<span class="emphasis no-wrap center">{label}</span>{/snippet}
    <div class="input">
        {@render input()}
    </div>
</Expand>
{:else if property.dataType === 'string' && property.markdown === true}
    <label for={field}>{label}</label>
    {@render input()}
{:else}
    <div class="grid">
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
    .grid {
        width: 30em;
        display: grid;
        grid-template-columns: 1fr 2fr;
        gap: 1rem;
    }
</style>
