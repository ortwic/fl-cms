<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { DocumentData } from 'firebase/firestore';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import { inputKind, isCompactValue, isLongText } from '../../../utils/property-type';
    import LabeledField from '../fields/LabeledField.svelte';

    interface Props {
        document: DocumentData;
        properties: Record<string, AnyProperty> | undefined;
        onupdate?: (args: UpdateArgs) => void;
        commands?: Snippet;
        disabled?: boolean;
    }

    let { document, properties, onupdate, commands, disabled = false }: Props = $props();
</script>

<!-- a map that is missing in the document is shown like an empty one -->
{#if properties && typeof properties === 'object'}
    <div class="x-flex-full"><span></span>{@render commands?.()}</div>
    <ul>
        {#each Object.entries(properties) as [field, prop]}
            <li title={prop.dataType} class:input-field={isCompactValue(prop, document?.[field]) && inputKind(prop, document?.[field]) !== 'image'}
                class:full-row={isLongText(prop)}>
                <LabeledField {field} property={prop} value={document?.[field]} {disabled} {onupdate} />
            </li>
        {/each}
    </ul>
{:else}
    <h2 class="emphasis no-wrap">Unsupported data structure</h2>
    <pre>{JSON.stringify(document, null, 2)}</pre>
{/if}

<style>
    /* values flow side by side as far as their content and the width allow, in the order of the schema */
    ul {
        list-style: none;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 1rem;
    }

    li {
        flex: 0 1 auto;
        min-width: 0;
        max-width: 100%;
    }

    /* inputs share the free space of their line */
    .input-field {
        flex: 1 1 20rem;
    }

    .full-row {
        flex: 1 1 100%;
    }
</style>
