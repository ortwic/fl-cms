import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { Tabulator } from 'tabulator-tables';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';

vi.mock('../../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});

import DictTable from './DictTable.svelte';
import { HELPER_ID } from '../../../models/content.type';

// `initialized` is set by Tabulator once it is built, but missing in its typings
type BuiltTabulator = Tabulator & { initialized: boolean };

/**
 * jsdom has no layout, so every element is 0px high and Tabulator's virtual DOM renders no rows at all.
 * With a fixed height the rows get rendered and initialized like in a browser.
 */
function stubLayout() {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 24 });
}

function restoreLayout() {
    delete (HTMLElement.prototype as any).clientHeight;
    delete (HTMLElement.prototype as any).offsetHeight;
}

const rowOf = (table: Tabulator, key: string) => table.getRows().find(row => row.getData().key === key)!;

async function renderMap(
    props: { record: Record<string, any>, columns: boolean | string[] },
    expectedRows = Object.keys(props.record).length
) {
    const onupdate = vi.fn();
    const { rerender } = renderRune(DictTable as any, { title: 'Meta', onupdate, ...props });
    let table!: Tabulator;
    await waitFor(() => {
        // findTable returns false as long as no table exists
        const found = (Tabulator.findTable('.tabulator') || [])[0] as BuiltTabulator | undefined;
        expect(found?.initialized && found.getRows().length).toBe(expectedRows);
        table = found!;
    });
    return { table, onupdate, rerender };
}

/** Clicks "Add element" and waits for the focus callback DictTable schedules for the new row. */
async function addElement(table: Tabulator, expectedRows: number) {
    await fireEvent.click(screen.getByTitle('Add element'));
    await waitFor(() => expect(table.getRows().length).toBe(expectedRows));
    await new Promise(resolve => setTimeout(resolve));
}

async function editCell(table: Tabulator, key: string, field: string, text: string) {
    const cell = rowOf(table, key).getCell(field);
    cell.edit();
    const input = cell.getElement().querySelector('input') as HTMLInputElement;
    expect(input).not.toBeNull();
    await fireEvent.input(input, { target: { value: text } });
    await fireEvent.keyDown(input, { key: 'Enter' });
}

describe('DictTable with a single value column', () => {
    beforeAll(() => {
        stubDomApis();
        stubLayout();
    });
    afterAll(restoreLayout);
    beforeEach(() => {
        document.body.innerHTML = '';
        localStorage.clear();
    });

    const record = () => ({ a: 'one', b: 'two' });

    it('shows every entry as a row with key and value', async () => {
        const { table } = await renderMap({ record: record(), columns: false });

        expect(table.getData()).toEqual([
            { key: 'a', value: 'one' },
            { key: 'b', value: 'two' },
        ]);
    });

    it('does not show the helper id as an entry', async () => {
        const { table } = await renderMap({ record: { ...record(), [HELPER_ID]: 1 }, columns: false }, 2);

        expect(table.getData().map(d => d.key)).toEqual(['a', 'b']);
    });

    it('does not accept the helper id as a key', async () => {
        const { table } = await renderMap({ record: record(), columns: false });
        await addElement(table, 3);

        await editCell(table, '', 'key', HELPER_ID);

        await waitFor(() => expect(table.getData().at(-1)).toEqual({ key: '' }));
    });

    it('shows the new values when the record changes', async () => {
        const { table, rerender } = await renderMap({ record: record(), columns: false });

        await rerender({ record: { a: 'changed', b: 'two' } });

        await waitFor(() => expect(rowOf(table, 'a').getData().value).toBe('changed'));
    });

    it('reports the whole map after a value was edited', async () => {
        const { table, onupdate } = await renderMap({ record: record(), columns: false });

        await editCell(table, 'a', 'value', 'changed');

        await waitFor(() => expect(onupdate).toHaveBeenCalledWith({ a: 'changed', b: 'two' }));
    });

    it('does not allow to change an existing key', async () => {
        const { table } = await renderMap({ record: record(), columns: false });

        const cell = rowOf(table, 'a').getCell('key');
        cell.edit();

        expect(cell.getElement().querySelector('input')).toBeNull();
    });

    it('reports the map without the entry after it was removed', async () => {
        const { table, onupdate } = await renderMap({ record: record(), columns: false });

        const [removeButton] = screen.getAllByTitle('Remove element');
        await fireEvent.click(removeButton);

        await waitFor(() => expect(onupdate).toHaveBeenCalledWith({ b: 'two' }));
        expect(table.getData().map(d => d.key)).toEqual(['b']);
    });

    it('adds one empty row for a new element and no second one while it is empty', async () => {
        const { table } = await renderMap({ record: record(), columns: false });

        await addElement(table, 3);
        await addElement(table, 3);

        expect(table.getData().at(-1)).toEqual({ key: '' });
        expect(table.getRows().length).toBe(3);
    });

    it('does not allow to edit the value of an entry without key', async () => {
        const { table } = await renderMap({ record: record(), columns: false });
        await addElement(table, 3);

        const cell = table.getRows().at(-1)!.getCell('value');
        cell.edit();

        expect(cell.getElement().querySelector('input')).toBeNull();
    });
});

describe('DictTable with several value columns', () => {
    beforeAll(() => {
        stubDomApis();
        stubLayout();
    });
    afterAll(restoreLayout);
    beforeEach(() => {
        document.body.innerHTML = '';
        localStorage.clear();
    });

    const record = () => ({ a: { x: '1', y: '2' }, b: { x: '3', y: '4' } });

    it('shows a column per value name', async () => {
        const { table } = await renderMap({ record: record(), columns: ['x', 'y'] });

        expect(table.getData()).toEqual([
            { key: 'a', x: '1', y: '2' },
            { key: 'b', x: '3', y: '4' },
        ]);
    });

    it('reports nested values after an edit', async () => {
        const { table, onupdate } = await renderMap({ record: record(), columns: ['x', 'y'] });

        await editCell(table, 'b', 'y', 'changed');

        await waitFor(() => expect(onupdate).toHaveBeenCalledWith({
            a: { x: '1', y: '2' },
            b: { x: '3', y: 'changed' },
        }));
    });
});
