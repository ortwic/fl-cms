<script lang="ts">
    import type { PreviewType } from '../../../packages/firecms_core/types/properties.simple';
    import { ICONS, isLoadable, kindOf, labelOf, youtubeThumbnail } from '../../../utils/url-preview';

    interface Props {
        url: string;
        /** What the schema expects, used if the address does not tell. */
        type?: PreviewType;
        alt?: string;
    }

    let { url, type, alt = '' }: Props = $props();

    // the address which could not be loaded as media, another address gets a new chance
    let failedUrl = $state('');

    const kind = $derived(url === failedUrl ? 'website' : kindOf(url, type ?? 'website'));
    const label = $derived(labelOf(url, kind));

    const failed = () => failedUrl = url;
</script>

{#if isLoadable(url)}
<figure class="url-preview">
    {#if kind === 'image'}
    <img src={url} {alt} class="preview" onerror={failed} />
    {:else if kind === 'youtube'}
    <img src={youtubeThumbnail(url)} alt="YouTube preview"
        onerror={failed} />
    {:else if kind === 'video'}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video src="{url}#t=0.1" preload="metadata" controls onerror={failed}></video>
    {:else}
    <div class="tile">
        <i class="bx bx-{ICONS[kind]}"></i>
        <span title={url}>{label}</span>
    </div>
    {#if kind === 'audio'}
    <audio src={url} preload="none" controls></audio>
    {/if}
    {/if}
</figure>
{/if}

<style>
    .url-preview {
        width: 12em;
        max-width: 100%;
        margin: .3rem 0 0;
    }

    /* a tile carries only an icon and a name, so it needs less room than a picture */
    .tile {
        width: 100%;
        height: 4.5em;
    }

    img, video {
        width: 100%;
        height: 7em;
        object-fit: contain;
    }

    .tile {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: .3rem;
        border: 1px solid var(--color-bg-0);
        border-radius: 6px;
    }

    .tile i {
        font-size: 1.5rem;
    }

    .tile span {
        max-width: 90%;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    audio {
        width: 100%;
    }
</style>
