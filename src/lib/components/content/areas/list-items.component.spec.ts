import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import '../../../extensions/array.extension';

vi.mock('../../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../../common/ui/CodeEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../../common/ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));

import ListItems from './ListItems.svelte';

const property = { dataType: 'array', of: { dataType: 'map', properties: { n: { dataType: 'string' } } } };

function renderCards() {
    const items = [{ n: 'a' }, { n: 'b' }];
    renderRune(ListItems as any, { items, property });
    return items;
}

const shownValues = () => [...document.querySelectorAll<HTMLInputElement>('input[type=text]')].map((input) => input.value);

async function click(selector: string, index = 0) {
    await fireEvent.click(document.querySelectorAll(selector)[index]);
}

describe('ListItems', () => {
    beforeAll(stubDomApis);

    it.each([
        ['add', '.card.new button'],
        ['remove', 'i.bx-x'],
        ['move', '[title="Move down"]'],
    ])('does not show the result of "%s" before it comes back from the store', async (_, selector) => {
        const items = renderCards();

        await click(selector);

        expect(shownValues()).toEqual(['a', 'b']);
        expect(items).toEqual([{ n: 'a' }, { n: 'b' }]);
    });

    it.each([
        ['edited', [{ n: 'a' }, { n: 'changed' }], 1],
        ['moved', [{ n: 'b' }, { n: 'a' }], 0],
    ])('keeps the card of an item which is %s', async (_, next, position) => {
        const view = renderRune(ListItems as any, { items: [{ n: 'a' }, { n: 'b' }], property });
        const card = document.querySelectorAll('input[type=text]')[1];

        await view.rerender({ items: next, property });

        expect(document.querySelectorAll('input[type=text]')[position]).toBe(card);
    });
});

describe('ListItems with key-value maps', () => {
    beforeAll(stubDomApis);

    it('has one header for a table', () => {
        const property = { dataType: 'array', of: { dataType: 'map', keyValue: true } };

        renderRune(ListItems as any, { items: [{ a: 'b' }], property });

        expect(screen.getAllByRole('button', { name: /^(Collapse|Expand)$/ })).toHaveLength(1);
        expect(screen.getByRole('button', { name: 'Move up' })).toBeTruthy();
        // one of the table and one of the list
        expect(screen.getAllByRole('button', { name: 'Add element' })).toHaveLength(2);
    });
});

describe('ListItems with dates', () => {
    beforeAll(stubDomApis);

    it('adds an empty date and keeps it a value', async () => {
        const onchanged = vi.fn();
        renderRune(ListItems as any, { items: [], property: { dataType: 'array', of: { dataType: 'date' } }, onchanged });

        await fireEvent.click(screen.getByRole('button', { name: 'Add element' }));

        expect(onchanged).toHaveBeenCalledWith({ data: [null], merge: true });
    });
});
