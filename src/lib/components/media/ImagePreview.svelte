<script lang="ts">
    import Modal from "../common/ui/Modal.svelte";
    import UrlPreview from "../common/ui/UrlPreview.svelte";

    interface Props {
        src: string | undefined;
        name?: string;
        onclose?: () => void;
    }

    let { src, name = '', onclose }: Props = $props();
</script>

<Modal open={!!src} onclose={() => onclose?.()}>
    {#if src}
        <div class="full-size">
            <UrlPreview url={src} type="image" alt={name} />
        </div>
    {/if}
</Modal>

<style>
    /* here the file is inspected, so it is not reduced to a thumbnail */
    .full-size :global(.url-preview) {
        width: auto;
    }

    .full-size :global(:is(img, video)) {
        width: auto;
        height: auto;
        max-width: 100%;
        max-height: 80vh;
    }
</style>
