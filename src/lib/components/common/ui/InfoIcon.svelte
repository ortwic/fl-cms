<script lang="ts">
    import PopupMenu from './PopupMenu.svelte';

    interface Props {
        /** Without a text there is no icon. */
        text?: string;
    }

    let { text }: Props = $props();

    let popup = $state<PopupMenu>();

    function show(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
        // below the icon, a click by keyboard has no pointer position
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        popup?.showPopupMenu({ clientX: left, clientY: bottom });
    }
</script>

{#if text}
<button type="button" class="clear info" title={text} aria-label="Description" onclick={show}>
    <i class="bx bx-info-circle"></i>
</button>
<PopupMenu bind:this={popup}>
    <div class="small description">{text}</div>
</PopupMenu>
{/if}

<style>
    .info {
        padding: 0 .2em;
    }

    .description {
        max-width: min(20rem, 90vw);
        padding: .5em .8em;
        white-space: pre-line;
        font-weight: normal;
        text-align: left;
        background-color: var(--color-bg-1);
    }
</style>
