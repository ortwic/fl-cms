import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, waitFor, screen } from '@testing-library/svelte';
import { EditorView } from '@codemirror/view';
import yaml from 'js-yaml';
import { stubDomApis } from '../../../tests/dom.stubs';
import { renderRune } from '../../../tests/render';
import { typeGroups } from '../../schema/property-snippets';

// the lib cannot be loaded by vitest (extensionless imports), lint, hover and completion are not under test
vi.mock('codemirror-json-schema', () => ({ handleRefresh: () => false, stateExtensions: () => [] }));
vi.mock('codemirror-json-schema/yaml', () => ({
    yamlSchemaLinter: () => () => [],
    yamlSchemaHover: () => () => null,
    yamlCompletion: () => () => null,
}));
vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../../stores/db/firestore.helper', async (importOriginal) => {
    const { of } = await import('rxjs');
    return {
        ...(await importOriginal<object>()),
        createSchemaStore: () => of({ updateProperties: vi.fn() }),
        createDocumentStore: () => of({ getDocuments: () => of([]) }),
    };
});

import CollectionEditor from './CollectionEditor.svelte';

const editorView = () => EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;
const editorText = () => editorView().state.doc.toString();
const editorValue = () => yaml.load(editorText()) as Record<string, any>;

async function renderEditor(properties: Record<string, unknown>) {
    renderRune(CollectionEditor as any, { item: { id: 'blog', path: 'blog', name: 'Blog', properties } as any });
    await waitFor(() => expect(document.querySelector('.cm-editor')).toBeTruthy());
}

/** Clicks the add bar of the level (dotted path, empty for the root) and chooses the type. */
async function openDialog(dataType: string, level = '') {
    const bar = await waitFor(() => {
        const element = document.querySelector<HTMLElement>(`.cm-property-add[data-level="${level}"] button`);
        expect(element).toBeTruthy();
        return element!;
    });
    await fireEvent.click(bar);
    const group = typeGroups.find((candidate) => candidate.types.includes(dataType as any))!;
    await fireEvent.click(await screen.findByRole('button', { name: group.label }));
    await screen.findByLabelText('Key *');
    if (group.types.length > 1) {
        await fireEvent.change(screen.getByLabelText('Data type'), { target: { value: dataType } });
    }
}

async function openEdit(propertyPath: string) {
    const button = await waitFor(() => {
        const element = document.querySelector<HTMLElement>(`[data-edit="${propertyPath}"]`);
        expect(element).toBeTruthy();
        return element!;
    });
    await fireEvent.click(button);
    await screen.findByLabelText('Key *');
}

const confirmed = async () => fireEvent.click(screen.getByRole('button', { name: 'Add' }));

describe('Adding a property through the dialog', () => {
    beforeAll(() => {
        stubDomApis();
        // jsdom has no layout, CodeMirror measures text ranges
        Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    });

    it('adds a property to the collection with the next order and marks the collection as changed', async () => {
        await renderEditor({ title: { dataType: 'string', order: 1 } });

        await openDialog('number');
        expect((screen.getByLabelText('Order') as HTMLInputElement).value).toBe('2');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'price' } });
        await fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Price' } });
        await confirmed();

        expect(editorValue().price).toEqual({ dataType: 'number', name: 'Price', order: 2 });
        await waitFor(() => expect(screen.getByTitle<HTMLButtonElement>('Save properties').disabled).toBe(false));
    });

    it('adds to the level of the add bar', async () => {
        await renderEditor({
            body: { dataType: 'set', oneOf: { properties: { text: { dataType: 'string' } } } },
        });

        await openDialog('boolean', 'body.oneOf.properties');
        expect(screen.getByText('New body > boolean')).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'flag' } });
        await confirmed();

        expect(editorValue().body.oneOf.properties).toEqual({
            text: { dataType: 'string' },
            flag: { dataType: 'boolean' },
        });
        expect(editorValue()).not.toHaveProperty('flag');
    });

    it('writes a checked checkbox and leaves unchanged ones out', async () => {
        await renderEditor({});

        await openDialog('string');
        expect((screen.getByLabelText('Editable') as HTMLInputElement).checked).toBe(true);
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'title' } });
        await fireEvent.click(screen.getByLabelText('Multiline'));
        await confirmed();

        expect(editorText()).toBe('title:\n  dataType: string\n  multiline: true');
    });

    it('creates a map and then adds into it with its add bar', async () => {
        await renderEditor({ title: { dataType: 'string' } });

        await openDialog('map');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'seo' } });
        await confirmed();
        expect(editorText()).toMatch(/seo:\n {2}dataType: map\n {2}properties:\n?$/);

        await openDialog('string', 'seo.properties');
        expect(screen.getByText('New seo > string')).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'metaTitle' } });
        await confirmed();

        expect(editorValue().seo).toEqual({ dataType: 'map', properties: { metaTitle: { dataType: 'string' } } });
    });

    it('creates a dict as a map with keyValue and explains it under specific', async () => {
        await renderEditor({});

        await openDialog('dict');
        expect(screen.getByText(/only planned/)).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'labels' } });
        await confirmed();

        expect(editorText()).toBe('labels:\n  dataType: map\n  keyValue: true');
    });

    it('adds into the map of an array item', async () => {
        await renderEditor({});

        await openDialog('array');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'links' } });
        await fireEvent.change(screen.getByLabelText('Item type'), { target: { value: 'map' } });
        await confirmed();
        expect(editorValue().links).toEqual({ dataType: 'array', of: { dataType: 'map', properties: null } });

        await openDialog('url', 'links.of.properties');
        expect(screen.getByText('New links > url')).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'target' } });
        await confirmed();

        expect(editorValue().links.of.properties).toEqual({ target: { dataType: 'url', url: true } });
    });

    it('shows the specific section only for complex types and keeps the advanced one collapsed', async () => {
        await renderEditor({});

        await openDialog('number');
        expect(screen.queryByText('Specific')).toBeNull();
        expect(screen.getByText('Advanced').closest('[aria-expanded]')!.getAttribute('aria-expanded')).toBe('false');
        expect(screen.getByText('General').closest('[aria-expanded]')!.getAttribute('aria-expanded')).toBe('true');
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        await openDialog('string');
        expect(screen.getByText('Specific')).toBeTruthy();
        expect(screen.getByLabelText('Multiline')).toBeTruthy();
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        await openDialog('file');
        expect(screen.getByText('Specific')).toBeTruthy();
        expect(screen.getByLabelText('Storage path *')).toBeTruthy();
    });

    it('starts an empty collection without braces', async () => {
        await renderEditor({});
        expect(editorText()).toBe('');

        await openDialog('string');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'title' } });
        await confirmed();

        expect(editorText()).toBe('title:\n  dataType: string');
    });

    it('does not accept a key that exists on the level', async () => {
        await renderEditor({ title: { dataType: 'string' } });

        await openDialog('string');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'title' } });

        expect(await screen.findByText(/exists already/)).toBeTruthy();
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add' }).disabled).toBe(true);
    });

    it('leaves the editor unchanged on cancel', async () => {
        await renderEditor({ title: { dataType: 'string' } });
        const before = editorText();

        await openDialog('date');
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(editorText()).toBe(before);
        await waitFor(() => expect(screen.queryByLabelText('Key *')).toBeNull());
    });

    it('edits an existing property, keeps its children and the other settings', async () => {
        await renderEditor({
            seo: { dataType: 'map', order: 3, validation: { required: true }, properties: { metaTitle: { dataType: 'string' } } },
        });

        await openEdit('seo');
        expect(screen.getByText('Edit seo')).toBeTruthy();
        expect((screen.getByLabelText('Key *') as HTMLInputElement).value).toBe('seo');
        expect((screen.getByLabelText('Order') as HTMLInputElement).value).toBe('3');
        await fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'SEO' } });
        await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(editorValue()).toEqual({
            seo: {
                dataType: 'map',
                name: 'SEO',
                order: 3,
                validation: { required: true },
                properties: { metaTitle: { dataType: 'string' } },
            },
        });
    });

    it('edits a nested property and can rename it', async () => {
        await renderEditor({
            seo: { dataType: 'map', properties: { metaTitle: { dataType: 'string', multiline: true }, other: { dataType: 'string' } } },
        });

        await openEdit('seo.properties.metaTitle');
        expect(screen.getByText('Edit seo > metaTitle')).toBeTruthy();
        expect((screen.getByLabelText('Multiline') as HTMLInputElement).checked).toBe(true);
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'other' } });
        expect(await screen.findByText(/exists already/)).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'title' } });
        await fireEvent.click(screen.getByLabelText('Multiline'));
        await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(editorValue().seo.properties).toEqual({ title: { dataType: 'string' }, other: { dataType: 'string' } });
    });

    it('removes a property from the dialog', async () => {
        await renderEditor({ title: { dataType: 'string' }, price: { dataType: 'number' }, tag: { dataType: 'string' } });

        await openEdit('price');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(editorText()).toBe('title:\n  dataType: string\ntag:\n  dataType: string\n');
    });

    it('removes the only property and leaves an empty document', async () => {
        await renderEditor({ title: { dataType: 'string' } });

        await openEdit('title');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(editorText().trim()).toBe('');
        expect(document.querySelector('.cm-property-add[data-level=""]')).toBeTruthy();
    });

    it('offers an add bar below every level, also an empty one', async () => {
        await renderEditor({});
        const view = editorView();
        view.dispatch({
            changes: { from: 0, to: 0, insert: 'seo:\n  dataType: map\n  properties:\nbody:\n  dataType: set\n  oneOf:\n    properties:\n      a:\n        dataType: string' },
        });

        await waitFor(() => {
            const levels = [...document.querySelectorAll<HTMLElement>('.cm-property-add')].map((el) => el.dataset.level);
            expect(levels).toEqual(['seo.properties', 'body.oneOf.properties', '']);
        });
    });

    it('offers number, boolean and date as one menu entry and writes the one chosen in the dialog', async () => {
        await renderEditor({});

        await openDialog('date');
        expect((screen.getByLabelText('Data type') as HTMLSelectElement).value).toBe('date');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'published' } });
        await confirmed();

        expect(editorValue().published.dataType).toBe('date');
    });

    it('has no type select for string and the containers', async () => {
        await renderEditor({});

        await openDialog('string');
        expect(screen.queryByLabelText('Data type')).toBeNull();
    });

    it('writes the column names of a dict', async () => {
        await renderEditor({});

        await openDialog('dict');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'labels' } });
        await fireEvent.input(screen.getByLabelText('Column names'), { target: { value: 'de, en' } });
        await confirmed();

        expect(editorValue().labels).toEqual({ dataType: 'map', keyValue: ['de', 'en'] });
    });

    it('changes the type of an existing simple property', async () => {
        await renderEditor({ size: { dataType: 'number', name: 'Size', order: 1 } });

        await openEdit('size');
        await fireEvent.change(screen.getByLabelText('Data type'), { target: { value: 'boolean' } });
        expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Size');
        await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(editorValue().size).toEqual({ dataType: 'boolean', name: 'Size', order: 1 });
    });

    it('edits a dict with column names', async () => {
        await renderEditor({ labels: { dataType: 'map', keyValue: ['de'] } });

        await openEdit('labels');
        expect((screen.getByLabelText('Column names') as HTMLInputElement).value).toBe('de');
        await fireEvent.input(screen.getByLabelText('Column names'), { target: { value: 'de, en' } });
        await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(editorValue().labels.keyValue).toEqual(['de', 'en']);
    });

    it('edits the item of an array with the full dialog, without a key', async () => {
        await renderEditor({ links: { dataType: 'array', name: 'Links', of: { dataType: 'string', name: 'Link' } } });

        const button = await waitFor(() => {
            const element = document.querySelector<HTMLElement>('[data-edit="links.of"]');
            expect(element).toBeTruthy();
            return element!;
        });
        await fireEvent.click(button);
        await screen.findByLabelText('Name');
        expect(screen.queryByLabelText('Key *')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
        expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Link');
        await fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'URL' } });
        await fireEvent.click(screen.getByLabelText('Multiline'));
        await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(editorValue().links).toEqual({ dataType: 'array', name: 'Links', of: { dataType: 'string', name: 'URL', multiline: true } });
    });
});
