<script lang="ts">
    import type { Snippet } from 'svelte';
    import collapse from 'svelte-collapse';

    interface Props {
        open?: boolean;
        duration?: number;
        easing?: string;
        onopen?: () => void;
        onclose?: () => void;
        header?: Snippet;
        children?: Snippet;
        /** A short hint of the content, shown while collapsed. */
        preview?: string;
    }

    let { open = $bindable(true), duration = 0.2, easing = 'ease', onopen, onclose, header, children, preview = '' }: Props = $props();

    function handleToggle () {
        open = !open;
        (open ? onopen : onclose)?.();
    }
</script>
 

<div class='card' class:open aria-expanded={open}>
    <span class="small card-header grid">
        <button title={open ? 'Collapse' : 'Expand'} type="button" class="clear" onclick={handleToggle}>
            <i class="bx bx-{open ? 'down' : 'right'}-arrow"></i>
        </button>
        {@render header?.()}
        {#if !open && preview}
        <button type="button" class="clear preview" onclick={handleToggle}>{preview}</button>
        {/if}
    </span>

    <div class='card-body' use:collapse={{open, duration, easing}}>
        {@render children?.()}
    </div>

</div>

<style lang="scss">
    .card-header {
        cursor: pointer;
        user-select: none;
        background-color: var(--color-bg-1);
        border-bottom: 1px solid var(--color-bg-3);
    
        button {
            padding: 0 .5em;
        }
    }

    .grid {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
    }

    .preview {
        grid-column: 2;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        text-align: left;
        font-weight: normal;
        padding: 0 .2em;
        color: var(--color-text-disabled);
    }
</style>