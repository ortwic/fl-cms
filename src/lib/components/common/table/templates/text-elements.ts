import { getProcessor } from 'bytemd';

/** The value as text, it is never read as HTML. */
export function createText(value: unknown): HTMLElement {
    const element = document.createElement('span');
    element.textContent = String(value ?? '');
    return element;
}

export function createMarkdown(value: unknown): HTMLElement {
    const element = document.createElement('span');
    // the processor removes scripts and event handlers from the rendered HTML
    element.innerHTML = getProcessor({}).processSync(String(value ?? '')).toString();
    return element;
}

// Tabulator accepts elements as list items, its types only know strings
export const asTextItem = createText as unknown as (label: string) => string;
