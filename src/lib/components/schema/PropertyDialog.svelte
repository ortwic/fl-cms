<script lang="ts">
    import { untrack } from 'svelte';
    import type { TargetLevel } from '../../directives/schemaEditor';
    import type { PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import { createPropertySnippets, propertyTypes, type SnippetDataType } from '../../schema/property-snippets';
    import { preventDefault } from '../../utils/event.helper';
    import Toolbar from '../ui/Toolbar.svelte';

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
    const inputs = $derived(type.fields.filter((field) => field.kind !== 'flag'));
    const flags = $derived(type.fields.filter((field) => field.kind === 'flag'));

    // fields that hold more text than a short value get two columns
    const wide = (key: string, kind: string) => key === 'description' || kind === 'values';

    let key = $state('');
    let values = $state<Record<string, string>>(untrack(() => snippets.initialValues(dataType, siblings)));

    const keyError = $derived(snippets.checkKey(key, siblings));

    function confirm() {
        if (!keyError) {
            onconfirm?.(key, values);
        }
    }
</script>

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">New property: {dataType}</span>
    {/snippet}
</Toolbar>

<form onsubmit={preventDefault(confirm)}>
    <p class="description">{type.description}</p>
    {#if type.note}
    <p class="info small">{type.note}</p>
    {/if}
    <p class="small">Adds to: <span class="emphasis">{snippets.describeTarget(level)}</span></p>

    <div class="fields">
        <div class="field">
            <label for="property-key">Key *</label>
            <input id="property-key" type="text" bind:value={key} required />
            {#if key && keyError}
            <span class="error small">{keyError}</span>
            {/if}
        </div>

        {#each inputs as field (field.key)}
        <div class="field" class:wide={wide(field.key, field.kind)}>
            <label for="property-{field.key}">{field.label}{field.required ? ' *' : ''}</label>
            {#if field.kind === 'choice'}
            <select id="property-{field.key}" value={values[field.key] ?? ''}
                onchange={(ev) => (values[field.key] = ev.currentTarget.value)}>
                {#each field.options ?? [] as option}
                <option value={option.value === undefined ? '' : String(option.value)}>{option.label}</option>
                {/each}
            </select>
            {:else if field.kind === 'values'}
            <!-- no bind:value: the form values are plain text -->
            <textarea id="property-{field.key}" rows="4" placeholder={field.placeholder}
                value={values[field.key] ?? ''}
                oninput={(ev) => (values[field.key] = ev.currentTarget.value)}></textarea>
            {:else}
            <!-- no bind:value: on type="number" it hands out numbers, the form values are plain text -->
            <input id="property-{field.key}" type={field.kind === 'number' ? 'number' : 'text'}
                placeholder={field.placeholder} required={field.required}
                value={values[field.key] ?? ''}
                oninput={(ev) => (values[field.key] = ev.currentTarget.value)} />
            {/if}
        </div>
        {/each}
    </div>

    {#if flags.length}
    <div class="flags">
        {#each flags as field (field.key)}
        <span class="no-wrap">
            <input type="checkbox" id="property-{field.key}" checked={snippets.isChecked(field, values)}
                onchange={(ev) => (values[field.key] = String(ev.currentTarget.checked))} />
            <label for="property-{field.key}">{field.label}</label>
        </span>
        {/each}
    </div>
    {/if}

    <div class="buttons x-flex">
        <button type="button" class="btn" onclick={() => onclose?.()}>Cancel</button>
        <button type="submit" class="btn" disabled={!!keyError}>Add</button>
    </div>
</form>

<style>
    form {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        padding: 0 0.4rem;
    }

    p {
        margin: 0;
    }

    /* the columns follow the width of the dialog, so a phone gets one and a desktop up to three */
    .fields {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
        gap: 0.6rem 1rem;
        margin-top: 0.6rem;
    }

    @container (min-width: 24rem) {
        .wide {
            grid-column: span 2;
        }
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .field > :is(input, select, textarea) {
        width: 100%;
        box-sizing: border-box;
    }

    .flags {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
        gap: 0.4rem 1rem;
        margin-top: 0.6rem;
    }

    .error {
        color: var(--color-hl);
    }

    .buttons {
        justify-content: flex-end;
        gap: 0.6rem;
        margin-top: 0.8rem;
    }
</style>
