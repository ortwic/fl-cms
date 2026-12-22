<script lang="ts">
    import { untrack } from 'svelte';
    import type { PropertyRecord } from '../../packages/firecms_core/types/properties.simple';
    import { createPropertySnippets, newProperty, switchableTypes } from '../../schema/property-snippets';
    import type { SnippetDataType } from '../../schema/property-snippets.type';
    import { preventDefault } from '../../utils/event.helper';
    import PropertyFields from './PropertyFields.svelte';
    import Toolbar from '../ui/Toolbar.svelte';

    interface Props {
        /** The data type to start with. Types of the same group can be switched in the dialog (`switchableTypes`). */
        dataType: SnippetDataType;
        /** Names of the properties above the level the property goes to, shown in the heading. */
        breadcrumb: string[];
        /** Properties that exist on the target level already. */
        siblings: PropertyRecord;
        /** Edits an existing property instead of adding one: its key and its settings as they are now. */
        existing?: { key: string; property: Record<string, any>; /** The key cannot be changed, as for the item of an array. */ keyFixed?: boolean };
        onsave?: (key: string, property: Record<string, any>) => void;
        /** Only offered when editing. */
        onremove?: () => void;
        onclose?: () => void;
    }

    let { dataType: initialType, breadcrumb, siblings, existing, onsave, onremove, onclose }: Props = $props();

    /** Settings that stay when the data type is switched. */
    const shared = ['name', 'order', 'description', 'columnWidth', 'readOnly', 'editable', 'hideFromCollection'];

    const snippets = createPropertySnippets();
    let dataType = $state(untrack(() => initialType));
    const choices = untrack(() => switchableTypes(initialType));
    // the form is the property itself, a copy of the existing one when editing
    let property = $state(untrack(() => withShells(existing ? structuredClone(existing.property) : newProperty(initialType, siblings))));
    let key = $state(untrack(() => existing?.key ?? ''));

    // the levels above the new property, so it is clear where it goes: `New content > seo > string`
    const heading = $derived(`${existing ? 'Edit' : 'New'} ${[...breadcrumb, existing?.key ?? dataType].join(' > ')}`);
    const keyError = $derived(snippets.checkKey(key, siblings));
    const storageError = $derived(dataType === 'file' && !property.storage?.storagePath?.trim());

    /** The objects the fields write into, an existing property may not have them. */
    function withShells(value: Record<string, any>) {
        if (initialType === 'file') {
            value.storage ??= {};
        }
        if (initialType === 'set') {
            value.oneOf ??= {};
        }
        return value;
    }

    function changeType(newType: SnippetDataType) {
        const fresh = newProperty(newType, siblings);
        for (const name of shared) {
            if (property[name] !== undefined) {
                fresh[name] = property[name];
            }
        }
        property = fresh;
        dataType = newType;
    }

    function submit() {
        if (!keyError && !storageError) {
            onsave?.(key.trim(), $state.snapshot(property));
        }
    }
</script>

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{heading}</span>
    {/snippet}
</Toolbar>

<form onsubmit={preventDefault(submit)}>
    <div class="head">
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
    </div>

    <PropertyFields {dataType} {property} />

    {#if storageError}
    <span class="error small">The storage path is required</span>
    {/if}
    <div class="buttons x-flex">
        {#if existing && !existing.keyFixed}
        <button type="button" class="btn" onclick={() => onremove?.()}>Remove</button>
        {/if}
        <button type="button" class="btn" onclick={() => onclose?.()}>Cancel</button>
        <button type="submit" class="btn" disabled={!!keyError || storageError}>{existing ? 'Save' : 'Add'}</button>
    </div>
</form>

<style>
    form {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        padding: 0 0.4rem;
    }

    .head {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
        gap: 0.6rem 1rem;
        padding: 0.6rem 0.4rem 0;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .field > :is(input, select) {
        width: 100%;
        box-sizing: border-box;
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
