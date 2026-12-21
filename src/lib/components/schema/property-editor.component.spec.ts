import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, waitFor, screen } from '@testing-library/svelte';
import { EditorView } from '@codemirror/view';
import yaml from 'js-yaml';
import { stubDomApis } from '../../../tests/dom.stubs';
import { renderRune } from '../../../tests/render';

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

async function openDialog(dataType: string) {
    await fireEvent.click(screen.getByTitle('Add property'));
    await fireEvent.click(await screen.findByRole('button', { name: dataType }));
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

    it('adds to the level of the cursor', async () => {
        await renderEditor({
            body: { dataType: 'set', oneOf: { properties: { text: { dataType: 'string' } } } },
        });
        const view = editorView();
        view.dispatch({ selection: { anchor: editorText().indexOf('dataType: string') + 3 } });

        await openDialog('boolean');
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

    it('creates a map and then adds into it with the cursor', async () => {
        await renderEditor({ title: { dataType: 'string' } });

        await openDialog('map');
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'seo' } });
        await confirmed();
        expect(editorText()).toMatch(/seo:\n {2}dataType: map\n {2}properties:\n?$/);

        // the cursor is on the new key: move it behind the empty `properties:`
        editorView().dispatch({ selection: { anchor: editorText().lastIndexOf('properties:') + 'properties:'.length } });
        await openDialog('string');
        expect(screen.getByText('New seo > string')).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key *'), { target: { value: 'metaTitle' } });
        await confirmed();

        expect(editorValue().seo).toEqual({ dataType: 'map', properties: { metaTitle: { dataType: 'string' } } });
    });

    it('creates a table as a map with keyValue and explains it under specific', async () => {
        await renderEditor({});

        await openDialog('table');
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

        editorView().dispatch({ selection: { anchor: editorText().lastIndexOf('properties:') + 'properties:'.length } });
        await openDialog('url');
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
});
