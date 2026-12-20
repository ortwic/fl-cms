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
    await screen.findByLabelText('Key');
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
        await fireEvent.input(screen.getByLabelText('Key'), { target: { value: 'price' } });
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
        expect(screen.getByText('body.oneOf.properties')).toBeTruthy();
        await fireEvent.input(screen.getByLabelText('Key'), { target: { value: 'flag' } });
        await confirmed();

        expect(editorValue().body.oneOf.properties).toEqual({
            text: { dataType: 'string' },
            flag: { dataType: 'boolean' },
        });
        expect(editorValue()).not.toHaveProperty('flag');
    });

    it('starts an empty collection without braces', async () => {
        await renderEditor({});
        expect(editorText()).toBe('');

        await openDialog('string');
        await fireEvent.input(screen.getByLabelText('Key'), { target: { value: 'title' } });
        await confirmed();

        expect(editorText()).toBe('title:\n  dataType: string');
    });

    it('does not accept a key that exists on the level', async () => {
        await renderEditor({ title: { dataType: 'string' } });

        await openDialog('string');
        await fireEvent.input(screen.getByLabelText('Key'), { target: { value: 'title' } });

        expect(await screen.findByText(/exists already/)).toBeTruthy();
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add' }).disabled).toBe(true);
    });

    it('leaves the editor unchanged on cancel', async () => {
        await renderEditor({ title: { dataType: 'string' } });
        const before = editorText();

        await openDialog('date');
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(editorText()).toBe(before);
        await waitFor(() => expect(screen.queryByLabelText('Key')).toBeNull());
    });
});
