import { getProcessor } from 'bytemd';

/**
 * The value as text, it is never read as HTML.
 * Typed as string too: Tabulator also takes elements where its types only know strings.
 */
export function createPlainText(value: unknown): HTMLElement & string {
    const element = document.createElement('span');
    element.textContent = String(value ?? '');
    return element as HTMLElement & string;
}

export function createMarkdown(value: unknown): HTMLElement {
    const element = document.createElement('span');
    // the processor removes scripts and event handlers from the rendered HTML
    element.innerHTML = getProcessor({}).processSync(String(value ?? '')).toString();
    return element;
}
