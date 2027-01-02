<script lang="ts">
    /** Names a document by its title and shortened id, without a title by the id. */
    interface Props {
        id: string;
        title?: string;
    }

    let { id, title = '' }: Props = $props();
</script>

<span class="document-label">
    {#if title}
    <span class="document-title" {title}>{title}</span>
    <span class="document-id" title={id}>(<span class="shortened">{id}</span>)</span>
    {:else}
    {id}
    {/if}
</span>

<style>
    .document-label {
        display: flex;
        gap: .4em;
        white-space: nowrap;
    }

    .document-title {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .document-id {
        display: inline-flex;
        flex-shrink: 0;
        color: var(--color-text-disabled);
    }

    .shortened {
        max-width: 8ch;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
</style>
