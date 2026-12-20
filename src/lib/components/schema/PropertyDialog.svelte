<script lang="ts">
    import { untrack } from 'svelte';
    import type { TargetLevel } from '../../directives/schemaEditor';
    import type { PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import { createPropertySnippets, propertyTypes, type SnippetDataType } from '../../schema/property-snippets';
    import { preventDefault } from '../../utils/event.helper';
    import Modal from '../ui/Modal.svelte';

    interface Props {
        dataType: SnippetDataType;
        level: TargetLevel;
        /** Properties that exist on the target level already. */
        siblings: PropertyRecord;
        onconfirm?: (key: string, values: Record<string, string>) => void;
        onclose?: () => void;
    }

    let { dataType, level, siblings, onconfirm, onclose }: Props = $props();

    const snippets = createPropertySnippets();
    const type = $derived(propertyTypes[dataType]);

    let key = $state('');
    let values = $state<Record<string, string>>(untrack(() => snippets.initialValues(dataType, siblings)));

    const keyError = $derived(snippets.checkKey(key, siblings));

    function confirm() {
        if (!keyError) {
            onconfirm?.(key, values);
        }
    }
</script>

<Modal open={true} {onclose}>
    <form class="y-flex" onsubmit={preventDefault(confirm)}>
        <h3>New property of type <span class="emphasis">{dataType}</span></h3>
        <p class="description">{type.description}</p>
        <p class="target">Adds to: <span class="emphasis">{snippets.describeTarget(level)}</span></p>

        <label for="property-key">Key</label>
        <input id="property-key" type="text" bind:value={key} required />
        {#if key && keyError}
            <span class="error">{keyError}</span>
        {/if}

        {#each type.fields as field (field.key)}
            <label for="property-{field.key}">{field.label}</label>
            {#if field.kind === 'choice'}
                <select id="property-{field.key}" bind:value={values[field.key]}>
                    {#each field.options ?? [] as option}
                        <option value={option.value === undefined ? '' : String(option.value)}>{option.label}</option>
                    {/each}
                </select>
            {:else}
                <!-- no bind:value: on type="number" it hands out numbers, the form values are plain text -->
                <input id="property-{field.key}" type={field.kind === 'number' ? 'number' : 'text'}
                    value={values[field.key] ?? ''}
                    oninput={(ev) => (values[field.key] = ev.currentTarget.value)} />
            {/if}
        {/each}

        <div class="buttons x-flex">
            <button type="button" class="btn" onclick={() => onclose?.()}>Cancel</button>
            <button type="submit" class="btn" disabled={!!keyError}>Add</button>
        </div>
    </form>
</Modal>

<style lang="scss">
    form {
        gap: 0.4em;
        min-width: min(24rem, 80vw);
    }

    .description {
        margin: 0 0 0.4em;
    }

    .target {
        margin: 0 0 0.6em;
    }

    .error {
        color: var(--color-error, #e05050);
    }

    .buttons {
        justify-content: flex-end;
        gap: 0.6em;
        margin-top: 0.8em;
    }
</style>
