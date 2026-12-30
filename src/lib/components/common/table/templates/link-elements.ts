import type { AnyProperty, FileProperty } from '../../../../packages/firecms_core/types/properties.simple';
import { currentStorage$ } from '../../../../services/storage/storage.service';
import { getCurrentValue } from '../../../../utils/rx.helper';
import { isRelativeUrl } from '../../../../utils/string.helper';
import { ICONS, isLoadable, kindOf, labelOf, youtubeThumbnail, type Kind } from '../../../../utils/url-preview';
import { createPlainText } from './text-elements';

export function createLinkPreview(value: unknown, prop: AnyProperty): HTMLElement {
    const text = typeof value === 'string' ? value : '';
    // only a file field holds paths of the storage
    const isStoragePath = prop.dataType === 'file' && text !== '' && isRelativeUrl(text);
    return isStoragePath || isLoadable(text) ? createLink(text, prop) : createPlainText(value);
}

/** It opens in a new tab. */
function createLink(href: string, prop: AnyProperty): HTMLElement {
    const link = document.createElement('a');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = href;
    if (isRelativeUrl(href)) {
        resolveFileUrl(href)
            .then(url => link.href = url).catch(console.warn);
    } else {
        link.href = href;
    }
    link.append(...createLinkContent(href, prop));
    return link;
}

/** A thumbnail for images and YouTube, otherwise an icon with a short name. */
function createLinkContent(url: string, prop: AnyProperty): (HTMLElement | string)[] {
    const isStoragePath = isRelativeUrl(url);
    const hint: unknown = prop.dataType === 'url' ? prop.url : (prop as FileProperty).preview;
    const fallback: Kind = isStoragePath ? 'file' : 'website';
    const kind = kindOf(url, typeof hint === 'string' ? hint as Kind : fallback);
    let content: (HTMLElement | string)[];
    if (kind === 'image') {
        content = [createImagePreview(url)];
    } else if (kind === 'youtube') {
        content = [createImagePreview(youtubeThumbnail(url), 'YouTube preview')];
    } else {
        const icon = document.createElement('i');
        icon.className = `bx bx-${ICONS[kind] ?? (kind === 'video' ? 'video' : 'file')}`;
        content = [icon, ` ${isStoragePath ? url.split('/').pop() : labelOf(url, kind)}`];
    }
    return content;
}

async function resolveFileUrl(path: string): Promise<string> {
    return getCurrentValue(currentStorage$, 'currentStorage$')
        .getFileUrl(path);
}

export function createImagePreview(value: string, alt?: string): HTMLElement {
    const img = document.createElement('img');
    img.classList.add('preview');
    if (isRelativeUrl(value)) {
        resolveFileUrl(value)
            .then(url => img.setAttribute('src', url))
            .catch(console.warn);
        img.setAttribute('alt', `Resolving path ${value}`);
    } else {
        img.setAttribute('src', value);
        img.setAttribute('alt', alt ?? '');
    }
    return img;
}
