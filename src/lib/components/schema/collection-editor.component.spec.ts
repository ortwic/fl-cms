import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { fireEvent, waitFor, screen } from '@testing-library/svelte';
import { EditorView } from '@codemirror/view';
import { stubDomApis } from '../../../tests/dom.stubs';
import { renderRune } from '../../../tests/render';

const updateProperties = vi.fn();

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
        createSchemaStore: () => of({ updateProperties }),
        createDocumentStore: () => of({ getDocuments: () => of([]) }),
    };
});

import CollectionEditor from './CollectionEditor.svelte';

const text = (order?: number) => ({ dataType: 'string', ...(order === undefined ? {} : { order }) });
const gallery = (properties: Record<string, unknown>) => ({ id: 'gallery', path: 'gallery', name: 'Gallery', properties });

const editorView = () => EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;
const shownKeys = () => [...editorView().state.doc.toString().matchAll(/^(\w+):/gm)].map((match) => match[1]);

async function renderEditor(item: ReturnType<typeof gallery>) {
    renderRune(CollectionEditor as any, { item: item as any });
    await waitFor(() => expect(document.querySelector('.cm-editor')).toBeTruthy());
}

describe('CollectionEditor', () => {
    beforeAll(() => {
        stubDomApis();
        // jsdom has no layout, CodeMirror measures text ranges
        Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    });
    beforeEach(() => updateProperties.mockClear());

    it('shows the properties in the sequence of their order, not as Firestore returns them', async () => {
        await renderEditor(gallery({ caption: text(2), id: text(0), url: text(1) }));

        expect(shownKeys()).toEqual(['id', 'url', 'caption']);
    });

    it('saves the sequence of the lines as order', async () => {
        await renderEditor(gallery({ caption: text(), id: text(), url: text() }));

        const view = editorView();
        const moved = 'url:\n  dataType: string\nid:\n  dataType: string\ncaption:\n  dataType: string\n';
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: moved } });
        await waitFor(() => expect(screen.getByTitle<HTMLButtonElement>('Save properties').disabled).toBe(false));
        await fireEvent.click(screen.getByTitle('Save properties'));

        await waitFor(() => expect(updateProperties).toHaveBeenCalledTimes(1));
        const saved = updateProperties.mock.calls[0][0].properties as Record<string, { order: number }>;
        expect(Object.entries(saved).map(([key, { order }]) => [key, order])).toEqual([['url', 0], ['id', 1], ['caption', 2]]);
    });

    it('shows a loaded template in the sequence of its order', async () => {
        await renderEditor(gallery({}));

        await fireEvent.click(screen.getByTitle('From templates'));
        await fireEvent.click(await screen.findByText('list'));

        expect(shownKeys()).toEqual(['id', 'title', 'order', 'description']);
    });
});
