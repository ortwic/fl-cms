<script module lang="ts">
    import type { PreviewType } from '../../../packages/firecms_core/types/properties.simple';

    export type Kind = PreviewType | 'youtube' | 'website';

    const YOUTUBE_ADDRESS = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/;

    const EXTENSIONS: [Kind, RegExp][] = [
        ['image', /\.(jpe?g|png|gif|webp|svg|avif)$/i],
        ['video', /\.(mp4|webm|ogv|mov|m4v)$/i],
        ['audio', /\.(mp3|wav|ogg|oga|m4a|aac|flac)$/i],
        ['file', /\.(pdf|zip|txt|csv|json|xml|docx?|xlsx?|pptx?)$/i],
    ];

    export const ICONS: Partial<Record<Kind, string>> = { audio: 'music', file: 'file', website: 'globe' };

    export function youtubeThumbnail(url: string): string {
        return `https://i.ytimg.com/vi/${url.match(YOUTUBE_ADDRESS)?.[1]}/mqdefault.jpg`;
    }

    /** The file name of a file, otherwise the domain, and the text itself if it is no address. */
    export function labelOf(url: string, kind: Kind): string {
        const address = parse(url);
        const name = address && kind !== 'website' ? fileName(address) : address?.hostname;
        return name || url;
    }

    /** Only addresses a browser can load safely, e.g. never `javascript:`. */
    export const isLoadable = (url: string) => /^(https?:\/\/|data:image\/)/i.test(url);

    /** The path of a storage address is encoded, e.g. `/o/images%2Fcat.png`. */
    export function fileName(url: URL): string {
        let path = url.pathname;
        try {
            path = decodeURIComponent(path);
        } catch {
            // a stray `%` keeps the path as it is
        }
        return path.split('/').pop() ?? '';
    }

    export function parse(url: string): URL | undefined {
        try {
            return new URL(url);
        } catch {
            return undefined;
        }
    }

    export function kindOf(url: string, hint: Kind): Kind {
        const address = parse(url);
        const name = address ? fileName(address) : '';
        let kind: Kind = url.startsWith('data:image/') ? 'image' : hint;
        if (YOUTUBE_ADDRESS.test(url)) {
            kind = 'youtube';
        } else {
            kind = EXTENSIONS.find(([, extension]) => extension.test(name))?.[0] ?? kind;
        }
        return kind;
    }
</script>

<script lang="ts">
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
