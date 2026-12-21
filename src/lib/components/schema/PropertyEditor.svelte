<script lang="ts">
    import { untrack } from 'svelte';
    import type { TargetLevel } from '../../directives/schemaEditor';
    import type { PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import {
        createPropertySnippets,
        propertyTypes,
        switchableTypes,
        type SnippetDataType,
        type SnippetField,
    } from '../../schema/property-snippets';
    import { preventDefault } from '../../utils/event.helper';
    import Expand from '../ui/Expand.svelte';
    import Toolbar from '../ui/Toolbar.svelte';

    interface Props {
        /** The data type to start with. Types of the same group can be switched in the dialog (`switchableTypes`). */
        dataType: SnippetDataType;
        level: TargetLevel;
        /** Properties that exist on the target level already. */
        siblings: PropertyRecord;
        /** Edits an existing property instead of adding one: its key and the form values it has now. */
        existing?: { key: string; values: Record<string, string>; /** The key cannot be changed, as for the item of an array. */ keyFixed?: boolean };
        onconfirm?: (key: string, values: Record<string, string>, dataType: SnippetDataType) => void;
        /** Only offered when editing. */
        onremove?: () => void;
        onclose?: () => void;
    }

    let { dataType: initialType, level, siblings, existing, onconfirm, onremove, onclose }: Props = $props();

    const snippets = createPropertySnippets();
    let dataType = $state(untrack(() => initialType));
    const choices = untrack(() => switchableTypes(initialType));
    const type = $derived(propertyTypes[dataType]);
    const fieldsOf = (group: 'general' | 'specific' | 'advanced', flags: boolean) =>
        type.fields.filter(
            (field) =>
                snippets.groupOf(field) === group && (field.kind === 'flag') === flags && snippets.isShown(field, values),
        );
    // the levels above the new property, so it is clear where it goes: `New content > seo > string`
    const heading = $derived(
        existing
            ? `Edit ${[...snippets.describeTarget(level), existing.key].join(' > ')}`
            : `New ${[...snippets.describeTarget(level), dataType].join(' > ')}`,
    );

    // fields that hold more text than a short value get two columns
    const wide = (field: SnippetField) => field.kind === 'values' || field.kind === 'longtext';

    let key = $state(untrack(() => existing?.key ?? ''));
    let values = $state<Record<string, string>>(
        untrack(() => existing?.values ?? snippets.initialValues(initialType, siblings)),
    );

    const keyError = $derived(snippets.checkKey(key, siblings));

    function changeType(newType: SnippetDataType) {
        values = snippets.switchType(values, dataType, newType, siblings);
        dataType = newType;
    }

    function confirm() {
        if (!keyError) {
            onconfirm?.(key, values, dataType);
        }
    }
</script>

{#snippet control(field: SnippetField)}
<div class="field" class:wide={wide(field)}>
    <label for="property-{field.key}">{field.label}{field.required ? ' *' : ''}</label>
    {#if field.kind === 'choice'}
    <select id="property-{field.key}" value={values[field.key] ?? ''}
        onchange={(ev) => (values[field.key] = ev.currentTarget.value)}>
        {#each field.options ?? [] as option}
        <option value={option.value === undefined ? '' : String(option.value)}>{option.label}</option>
        {/each}
    </select>
    {:else if field.kind === 'values' || field.kind === 'longtext'}
    <!-- no bind:value: the form values are plain text -->
    <textarea id="property-{field.key}" rows={field.kind === 'values' ? 4 : 3} placeholder={field.placeholder}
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
{/snippet}

{#snippet checkbox(field: SnippetField)}
<span class="no-wrap">
    <input type="checkbox" id="property-{field.key}" checked={snippets.isChecked(field, values)}
        onchange={(ev) => (values[field.key] = String(ev.currentTarget.checked))} />
    <label for="property-{field.key}">{field.label}</label>
</span>
{/snippet}

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{heading}</span>
    {/snippet}
</Toolbar>

<form onsubmit={preventDefault(confirm)}>
    <p class="description">{type.description}</p>

    <Expand>
        {#snippet header()}
        <span class="emphasis no-wrap center">General</span>
        {/snippet}
        <div class="fields">
            {#if choices.length > 1}
            <div class="field">
                <label for="property-type">Data type</label>
                <select id="property-type" value={dataType} onchange={(ev) => changeType(ev.currentTarget.value as SnippetDataType)}>
                    {#each choices as choice}
                    <option value={choice}>{choice}</option>
                    {/each}
                </select>
            </div>
            {/if}
            {#if !existing?.keyFixed}
            <div class="field">
                <label for="property-key">Key *</label>
                <input id="property-key" type="text" bind:value={key} required />
                {#if key && keyError}
                <span class="error small">{keyError}</span>
                {/if}
            </div>
            {/if}
            {#each fieldsOf('general', false) as field (field.key)}
            {@render control(field)}
            {/each}
        </div>
    </Expand>

    <!-- only the complex types have settings and hints of their own -->
    {#if type.note || fieldsOf('specific', false).length || fieldsOf('specific', true).length}
    <Expand>
        {#snippet header()}
        <span class="emphasis no-wrap center">Specific</span>
        {/snippet}
        {#if type.note}
        <p class="info small note">{type.note}</p>
        {/if}
        <div class="fields">
            {#each fieldsOf('specific', false) as field (field.key)}
            {@render control(field)}
            {/each}
        </div>
        <div class="flags">
            {#each fieldsOf('specific', true) as field (field.key)}
            {@render checkbox(field)}
            {/each}
        </div>
    </Expand>
    {/if}

    <Expand open={false}>
        {#snippet header()}
        <span class="emphasis no-wrap center">Advanced</span>
        {/snippet}
        <div class="fields">
            {#each fieldsOf('advanced', false) as field (field.key)}
            {@render control(field)}
            {/each}
        </div>
        <div class="flags">
            {#each fieldsOf('advanced', true) as field (field.key)}
            {@render checkbox(field)}
            {/each}
        </div>
    </Expand>

    <div class="buttons x-flex">
        {#if existing && !existing.keyFixed}
        <button type="button" class="btn" onclick={() => onremove?.()}>Remove</button>
        {/if}
        <button type="button" class="btn" onclick={() => onclose?.()}>Cancel</button>
        <button type="submit" class="btn" disabled={!!keyError}>{existing ? 'Save' : 'Add'}</button>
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
    .fields,
    .flags {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
        gap: 0.6rem 1rem;
        padding: 0.6rem 0.4rem;
    }

    .flags {
        gap: 0.4rem 1rem;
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

    .note {
        margin: 0.6rem 0.4rem 0;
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
