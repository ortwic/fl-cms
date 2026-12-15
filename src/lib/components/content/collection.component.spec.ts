import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { of } from 'rxjs';
import { Tabulator } from 'tabulator-tables';
import { stubDomApis } from '../../../tests/dom.stubs';
import { renderRune } from '../../../tests/render';

vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('@keenmate/svelte-spa-router', () => ({ push: vi.fn() }));
vi.mock('../ui/CodeEditor.svelte', async () => ({ default: (await import('../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../tests/stubs/BytemdEditor.svelte')).default }));

import Collection from './Collection.svelte';

const schema = {
    name: 'Pages',
    properties: {
        title: { dataType: 'string' },
        count: { dataType: 'number' },
        slug: { dataType: 'string', readOnly: true },
    },
};

const initialDocs = [
    { id: 'a', title: 'first', count: 1, slug: 'first' },
    { id: 'b', title: 'second', count: 2, slug: 'second' },
];

function createStore(docs = initialDocs) {
    const setDocuments = vi.fn().mockResolvedValue(true);
    const store = {
        path: 'pages',
        getDocuments: () => of(docs),
        countDocuments: () => of(docs.length),
        setDocuments,
        setDocument: vi.fn().mockResolvedValue(true),
        removeDocuments: vi.fn().mockResolvedValue(true),
        getDocumentsAsync: vi.fn().mockResolvedValue({ docs, nextCursor: null }),
    };
    return { store, setDocuments };
}

// `initialized` is set by Tabulator once it is built, but missing in its typings
type BuiltTabulator = Tabulator & { initialized: boolean };

async function renderCollection() {
    const { store, setDocuments } = createStore();
    renderRune(Collection as any, {
        schema$: of(schema),
        documentStore$: of(store),
    });
    let table!: Tabulator;
    await waitFor(() => {
        // findTable returns false as long as no table exists
        const found = (Tabulator.findTable('#table') || [])[0] as BuiltTabulator | undefined;
        expect(found?.initialized && found.getRows().length).toBe(initialDocs.length);
        table = found!;
    });
    return { table, setDocuments, store };
}

/** Types into the cell editor the same way a user does: open editor, change text, confirm with Enter. */
async function editCell(table: Tabulator, id: string, field: string, text: string) {
    const cell = table.getRow(id).getCell(field);
    cell.edit();
    const input = cell.getElement().querySelector('input') as HTMLInputElement;
    expect(input).not.toBeNull();
    await fireEvent.input(input, { target: { value: text } });
    await fireEvent.keyDown(input, { key: 'Enter' });
}

describe('Collection cell edit', () => {
    beforeAll(() => stubDomApis());
    beforeEach(() => {
        document.body.innerHTML = '';
        document.head.innerHTML = '';
        const footer = document.createElement('footer');
        document.body.append(footer);
    });

    it('renders a row for every document', async () => {
        const { table } = await renderCollection();

        expect(table.getData().map(d => d.id)).toEqual(['a', 'b']);
    });

    it('saves an edited text cell as string', async () => {
        const { table, setDocuments } = await renderCollection();

        await editCell(table, 'a', 'title', 'changed');

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith({ id: 'a', title: 'changed' }));
    });

    it('saves an edited number cell as number', async () => {
        const { table, setDocuments } = await renderCollection();

        await editCell(table, 'a', 'count', '5');

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith({ id: 'a', count: 5 }));
    });

    it('does not offer an editor for read-only properties', async () => {
        const { table } = await renderCollection();

        expect(table.getColumn('slug').getDefinition().editor).toBeUndefined();
        expect(table.getColumn('title').getDefinition().editor).toBeDefined();
    });

    it('applies an edit to all selected rows when several rows are selected', async () => {
        const { table, setDocuments } = await renderCollection();
        table.selectRow(['a', 'b']);

        await editCell(table, 'a', 'title', 'same');

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith(
            { id: 'a', title: 'same' },
            { id: 'b', title: 'same' },
        ));
    });

    it('edits only the edited row when it is not part of the selection', async () => {
        const { table, setDocuments } = await renderCollection();
        table.selectRow(['b']);

        await editCell(table, 'a', 'title', 'only a');

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith({ id: 'a', title: 'only a' }));
    });
});

describe('Collection delete', () => {
    beforeAll(() => stubDomApis());
    beforeEach(() => {
        document.body.innerHTML = '';
        document.body.append(document.createElement('footer'));
    });

    it('removes the selected rows from the store and the table', async () => {
        const { table, store } = await renderCollection();
        table.selectRow(['b']);

        await fireEvent.click(screen.getByTitle('Delete selected rows'));

        await waitFor(() => expect(store.removeDocuments).toHaveBeenCalledWith('b'));
        await waitFor(() => expect(table.getData().map(d => d.id)).toEqual(['a']));
    });
});
