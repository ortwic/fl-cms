import { HELPER_ID } from "../models/content.type";
/**
 * normalize path: remove duplicate slashes and trim
 * @param path 
 * @returns 
 */
export const normalizePath = (path?: string) => path?.replace(/\/+/g, '/').trim();
export const trimSlashes = (path?: string) => path?.replace(/^\/|\/$/g, '').trim();

export function isRelativeUrl(url?: string | null): boolean {
    return typeof url === 'string' && !url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('data:') || false;
}

export function getInitials(text: string, maxLength = 2) {
    const segments = text.split(/\W|_/);
    if (segments.length > 1) {
        return segments.map(s => s[0]).join('')
            .substring(0, maxLength)
            .toUpperCase();
    }
    if (text.length > 1) {
        return text.substring(0, maxLength).toUpperCase();
    }
    return text;
}

const PREVIEW_LENGTH = 80;
const CHECKED = '☑';
const UNCHECKED = '☐';

/** The first plain values of a nested value in one line, ids for internal use left out. */
export function toPreview(value: unknown): string {
    return plainValues(value).join(' | ').slice(0, PREVIEW_LENGTH);
}

/** Only maps and lists are entered: objects such as references contain cycles. */
function plainValues(value: unknown, name = ''): string[] {
    let values: string[] = [];
    // timestamps are shown as the date they stand for
    const item = typeof (value as any)?.toDate === 'function' ? (value as any).toDate().toISOString() : value;
    if (Array.isArray(item) || isPlainObject(item)) {
        values = Object.entries(item as object)
            .filter(([key]) => key !== HELPER_ID)
            .flatMap(([key, child]) => plainValues(child, Array.isArray(item) ? '' : key));
    } else if (typeof item === 'boolean') {
        // `true` says nothing without the name of the field
        values = [`${item ? CHECKED : UNCHECKED} ${name}`.trim()];
    } else if (item !== null && item !== undefined && item !== '' && typeof item !== 'object') {
        values = [String(item)];
    }
    return values;
}

const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** For places which read a text as HTML, e.g. a table formatter returning a string. */
export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function isPlainObject(value: unknown): value is object {
    return !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

/** The keys of a map in one line. */
export function toKeyPreview(record: object | null | undefined): string {
    return Object.keys(record ?? {}).filter((key) => key !== HELPER_ID).join(' | ');
}
