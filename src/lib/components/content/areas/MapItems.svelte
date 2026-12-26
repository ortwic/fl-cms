<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { DocumentData } from 'firebase/firestore';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { isCompactValue } from '../../../utils/property-type';
    import LabeledField from '../fields/LabeledField.svelte';

    interface Props {
        document: DocumentData;
        properties: Record<string, AnyProperty> | undefined;
        onupdate?: (args: UpdateArgs) => void;
        commands?: Snippet;
    }

    let { document, properties, onupdate, commands }: Props = $props();
</script>

<!-- a map that is missing in the document is shown like an empty one -->
{#if properties && typeof properties === 'object'}
    <div class="x-flex-full"><span></span>{@render commands?.()}</div>
    <ul>
        {#each Object.entries(properties) as [field, prop]}
            <li title={prop.dataType} class:full-row={!isCompactValue(prop, document?.[field])}>
                <LabeledField {field} property={prop} value={document?.[field]} {onupdate} />
            </li>
        {/each}
    </ul>
{:else}
    <h2 class="emphasis no-wrap">Unsupported data structure</h2>
    <pre>{JSON.stringify(document, null, 2)}</pre>
{/if}

<style>
    /* as many columns as fit, the reading order stays the order of the schema */
    ul {
        list-style: none;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
        align-items: start;
        gap: 1rem;
    }

    li {
        min-width: 0;
    }

    .full-row {
        grid-column: 1 / -1;
    }
</style>
