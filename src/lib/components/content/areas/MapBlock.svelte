<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { DocumentData } from 'firebase/firestore';
    import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from '../../../models/schema.type';
    import LabeledField from '../fields/LabeledField.svelte';

    interface Props {
        document: DocumentData;
        properties: Record<string, AnyProperty> | undefined;
        onupdate?: (args: UpdateArgs) => void;
        commands?: Snippet;
    }

    let { document, properties, onupdate, commands }: Props = $props();
</script>

{#if document && properties && typeof properties === 'object'}
    <div class="x-flex-full"><span></span>{@render commands?.()}</div>
    <ul>
        {#each Object.entries(properties) as [field, prop]}
            <li title={prop.dataType}>
                <LabeledField {field} property={prop} value={document[field]} {onupdate} />
            </li>
        {/each}
    </ul>
{:else if !document}
    <h2 class="emphasis no-wrap">Missing data node ({document})</h2>
{:else}
    <h2 class="emphasis no-wrap">Unsupported data structure</h2>
    <pre>{JSON.stringify(document, null, 2)}</pre>
{/if}

<style>
    ul {
        list-style: none;
        padding: 0;
    }

    li {
        margin-bottom: 1em;
    }
</style>
