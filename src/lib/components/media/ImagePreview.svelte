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
        <UrlPreview url={src} type="image" alt={name} />
    {/if}
</Modal>