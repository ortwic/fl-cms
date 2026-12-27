import type { PreviewType } from '../packages/firecms_core/types/properties.simple';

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
