import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { of } from 'rxjs';
import { Tabulator } from 'tabulator-tables';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import { showError } from '../../../stores/notification.store';

vi.mock('../../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('@keenmate/svelte-spa-router', () => ({ push: vi.fn() }));
vi.mock('../../../stores/notification.store', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../stores/notification.store')>()),
    showError: vi.fn(),
    showInfo: vi.fn(),
}));
vi.mock('../../common/ui/CodeEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../../common/ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));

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

function createStore(docs: Record<string, unknown>[] = initialDocs, total = docs.length) {
    const setDocuments = vi.fn().mockResolvedValue(true);
    const store = {
        path: 'pages',
        getDocuments: () => of(docs),
        countDocuments: () => of(total),
        setDocuments,
        setDocument: vi.fn().mockResolvedValue(true),
        removeDocuments: vi.fn().mockResolvedValue(true),
        getDocumentsAsync: vi.fn().mockResolvedValue({ docs, nextCursor: null }),
    };
    return { store, setDocuments };
}

// `initialized` is set by Tabulator once it is built, but missing in its typings
type BuiltTabulator = Tabulator & { initialized: boolean };

async function renderStore(store: ReturnType<typeof createStore>['store'], expectedRows: number, collection: object = schema) {
    const view = renderRune(Collection as any, {
        schema$: of(collection),
        documentStore$: of(store),
    });
    let table!: Tabulator;
    await waitFor(() => {
        // findTable returns false as long as no table exists
        const found = (Tabulator.findTable('#table') || [])[0] as BuiltTabulator | undefined;
        expect(found?.initialized && found.getRows().length).toBe(expectedRows);
        table = found!;
    });
    return { table, view };
}

async function renderCollection() {
    const { store, setDocuments } = createStore();
    const { table } = await renderStore(store, initialDocs.length);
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

    it('offers the texts of a choice list', async () => {
        const status = { dataType: 'string', enumValues: ['draft', 'public'] };
        const { store } = createStore();
        const { table } = await renderStore(store, initialDocs.length, { ...schema, properties: { status } });

        table.getRow('a').getCell('status').edit();
        await fireEvent.focus(table.getRow('a').getCell('status').getElement().querySelector('input')!);

        await waitFor(() => expect([...document.querySelectorAll('.tabulator-edit-list-item')].map((item) => item.textContent))
            .toEqual(['draft', 'public']));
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

function resetDom() {
    document.body.innerHTML = '';
    document.body.append(document.createElement('footer'));
}

describe('Collection add entry', () => {
    beforeAll(() => stubDomApis());
    beforeEach(resetDom);

    async function openAddDialog() {
        const rendered = await renderCollection();
        await fireEvent.click(screen.getByTitle('Add new entry'));
        const input = await screen.findByPlaceholderText('documentId') as HTMLInputElement;
        return { ...rendered, input };
    }

    it('suggests a chronological id', async () => {
        const { input } = await openAddDialog();

        expect(input.value).toMatch(/^\w{8}$/);
    });

    it('cannot add an entry without an id', async () => {
        const { input } = await openAddDialog();

        await fireEvent.input(input, { target: { value: '' } });

        expect(screen.getByText('Add to collection').closest('button')!.disabled).toBe(true);
    });

    it('marks the button as overwrite when the id is already used', async () => {
        const { input } = await openAddDialog();

        await fireEvent.input(input, { target: { value: 'a' } });

        const button = (await screen.findByText('Overwrite existing entry')).closest('button')!;
        expect(button.classList.contains('overwrite')).toBe(true);
        expect(screen.queryByText('Add to collection')).toBeNull();
    });

    it('keeps the plain button for an unused id', async () => {
        const { input } = await openAddDialog();

        await fireEvent.input(input, { target: { value: 'unused' } });

        const button = screen.getByText('Add to collection').closest('button')!;
        expect(button.classList.contains('overwrite')).toBe(false);
    });

    it('creates an entry with the given id and the defaults of the schema', async () => {
        const { store, input } = await openAddDialog();

        await fireEvent.input(input, { target: { value: 'new-page' } });
        await fireEvent.click(screen.getByText('Add to collection'));

        await waitFor(() => expect(store.setDocument).toHaveBeenCalledWith(
            { id: 'new-page', title: '', count: 0, slug: '' },
            true,
        ));
    });

    it('creates the entry on Enter as well', async () => {
        const { store, input } = await openAddDialog();

        await fireEvent.input(input, { target: { value: 'via-enter' } });
        await fireEvent.keyDown(input, { key: 'Enter' });

        await waitFor(() => expect(store.setDocument).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'via-enter' }),
            true,
        ));
    });
});

describe('Collection export', () => {
    beforeAll(() => stubDomApis());
    beforeEach(() => {
        resetDom();
        vi.mocked(showError).mockClear();
    });

    function readBlob(blob: Blob): Promise<string> {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsText(blob);
        });
    }

    it('downloads all documents as YAML named after the collection path', async () => {
        const blobs: Blob[] = [];
        window.URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), 'blob:test'));
        let fileName = '';
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            fileName = this.download;
        });
        await renderCollection();

        await fireEvent.click(screen.getByTitle('Export to YAML'));

        await waitFor(() => expect(blobs).toHaveLength(1));
        expect(fileName).toBe('pages.yaml');
        const text = await readBlob(blobs[0]);
        expect(text).toContain('id: a');
        expect(text).toContain('title: second');
    });

    it('reports an error when the documents cannot be loaded', async () => {
        const { store } = createStore();
        store.getDocumentsAsync.mockRejectedValue(new Error('offline'));
        await renderStore(store, initialDocs.length);

        await fireEvent.click(screen.getByTitle('Export to YAML'));

        // one argument: a second one would be taken as the duration of the message
        await waitFor(() => expect(showError).toHaveBeenCalledWith('Failed to download documents: offline'));
    });
});

describe('Collection import', () => {
    beforeAll(() => stubDomApis());
    beforeEach(() => {
        resetDom();
        vi.mocked(showError).mockClear();
    });

    /** jsdom has no Blob.text(), the importer relies on it. */
    function selectFile(container: HTMLElement, name: string, content: string) {
        const file = new File([content], name);
        Object.defineProperty(file, 'text', { value: async () => content });
        const input = container.querySelector('input[type="file"]') as HTMLInputElement;
        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        return fireEvent.change(input);
    }

    it('stores the documents of a confirmed file', async () => {
        const { store, setDocuments } = createStore();
        const { view } = await renderStore(store, initialDocs.length);

        await selectFile(view.container, 'import.json', JSON.stringify([
            { id: 'i1', title: 'imported 1' },
            { id: 'i2', title: 'imported 2' },
        ]));
        await fireEvent.click(await screen.findByText('Confirm'));

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith(
            { id: 'i1', title: 'imported 1' },
            { id: 'i2', title: 'imported 2' },
        ));
    });

    it('derives the id from the name field when an entry has none', async () => {
        const { store, setDocuments } = createStore();
        const { view } = await renderStore(store, initialDocs.length);

        await selectFile(view.container, 'import.json', JSON.stringify([{ name: 'Hello World', title: 't' }]));
        await fireEvent.click(await screen.findByText('Confirm'));

        await waitFor(() => expect(setDocuments).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'hello-world', title: 't' }),
        ));
    });

    it('does not store anything when the file cannot be parsed', async () => {
        const { store, setDocuments } = createStore();
        const { view } = await renderStore(store, initialDocs.length);

        await selectFile(view.container, 'broken.json', '{ not json');

        await waitFor(() => expect(showError).toHaveBeenCalled());
        expect(screen.queryByText('Confirm')).toBeNull();
        expect(setDocuments).not.toHaveBeenCalled();
    });

    it('reports the error with its detail when storing fails', async () => {
        const { store, setDocuments } = createStore();
        setDocuments.mockImplementation(() => { throw new Error('boom'); });
        const { view } = await renderStore(store, initialDocs.length);

        await selectFile(view.container, 'import.json', JSON.stringify([{ id: 'i1', title: 'imported 1' }]));
        await fireEvent.click(await screen.findByText('Confirm'));

        // one argument: a second one would be taken as the duration of the message
        await waitFor(() => expect(showError).toHaveBeenCalledWith('Failed to import documents: boom'));
    });
});

describe('Collection lazy loading', () => {
    beforeAll(() => stubDomApis());
    beforeEach(resetDom);

    const page = (from: number, size: number) =>
        Array.from({ length: size }, (_, i) => ({ id: `d${from + i}`, title: `doc ${from + i}`, count: from + i, slug: '' }));

    /** More than the realtime threshold (250) documents, so the source is paginated: 100 per page. */
    function createPagedStore() {
        const { store, setDocuments } = createStore([], 300);
        store.getDocumentsAsync.mockImplementation(async (cursor: string | null) => {
            if (cursor === null) return { docs: page(0, 100), nextCursor: 'page-2' };
            if (cursor === 'page-2') return { docs: page(100, 100), nextCursor: 'page-3' };
            return { docs: page(200, 100), nextCursor: null };
        });
        return { store, setDocuments };
    }

    /** Scrolls the table body to the end, like the user does. */
    function scrollToEnd(table: Tabulator, top: number) {
        const holder = table.rowManager.element as HTMLElement;
        Object.defineProperty(holder, 'scrollTop', { value: top, configurable: true });
        holder.dispatchEvent(new Event('scroll'));
    }

    it('loads the first page only and shows the total', async () => {
        const { store } = createPagedStore();

        await renderStore(store, 100);

        expect(store.getDocumentsAsync).toHaveBeenCalledTimes(1);
        expect(store.getDocumentsAsync).toHaveBeenCalledWith(null, 100);
        expect(screen.getByText(/Σ 100\/300/)).toBeInTheDocument();
    });

    it('loads the next page when scrolled to the end and appends it', async () => {
        const { store } = createPagedStore();
        const { table } = await renderStore(store, 100);

        scrollToEnd(table, 50);

        // jsdom has no layout (height 0), so the end is always reached and further pages may follow immediately
        await waitFor(() => expect(table.getRows().length).toBeGreaterThanOrEqual(200));
        expect(store.getDocumentsAsync).toHaveBeenNthCalledWith(2, 'page-2', 100);
        expect(table.getData().slice(0, 2).map(d => d.id)).toEqual(['d0', 'd1']);
        expect(table.getData()[100].id).toBe('d100');
    });

    it('stops loading after the last page', async () => {
        const { store } = createPagedStore();
        const { table } = await renderStore(store, 100);

        scrollToEnd(table, 50);
        await waitFor(() => expect(table.getRows().length).toBe(300));
        scrollToEnd(table, 100);
        await new Promise(resolve => setTimeout(resolve, 50));

        expect(store.getDocumentsAsync).toHaveBeenCalledTimes(3);
        expect(table.getRows().length).toBe(300);
    });
});
