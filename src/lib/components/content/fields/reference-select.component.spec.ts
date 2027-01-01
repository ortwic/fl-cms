import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import ReferenceSelect from './ReferenceSelect.svelte';

vi.mock('../../../services/project/firestore.helper', async () => {
    const { of } = await import('rxjs');
    const { initializeApp } = await import('firebase/app');
    const { getFirestore } = await import('firebase/firestore');
    const writers = [{ id: 'ada', name: 'Ada' }, { id: 'alan', name: 'Alan' }];
    const store = {
        path: 'writers',
        countDocuments: () => of(writers.length),
        getDocuments: () => of(writers),
        getDocument: (id: string) => of(writers.find((writer) => writer.id === id)),
    };
    const schema = { properties: { name: { dataType: 'string', showInPreview: true } } };
    return {
        currentFirestore$: of(getFirestore(initializeApp({ projectId: 'demo-reference' }))),
        createDocumentStore: () => of(store),
        createSchemaStore: () => of({ getCollectionFromFullPath: () => of(schema) }),
    };
});

function renderSelect(props: object = {}) {
    const onchanged = vi.fn();
    renderRune(ReferenceSelect as any, { path: 'writers', value: null, onchanged, ...props });
    return onchanged;
}

const referenceTo = (path: string) => expect.objectContaining({ path });

describe('ReferenceSelect', () => {
    beforeAll(stubDomApis);

    it('reports the document picked from the filtered list', async () => {
        const onchanged = renderSelect();
        await fireEvent.click(screen.getByTitle('Select document'));

        await fireEvent.input(screen.getByLabelText('Search'), { target: { value: 'alan' } });

        expect(screen.queryByText('Ada')).toBeNull();
        await fireEvent.click(screen.getByText('Alan'));
        expect(onchanged).toHaveBeenCalledWith(referenceTo('writers/alan'));
    });

    it('completes a typed id with the collection', async () => {
        const onchanged = renderSelect();
        const input = screen.getByPlaceholderText('writers/id');

        await fireEvent.input(input, { target: { value: 'ada' } });
        await fireEvent.blur(input);

        expect(onchanged).toHaveBeenCalledWith(referenceTo('writers/ada'));
    });

    it('removes the reference', async () => {
        const onchanged = renderSelect({ value: { path: 'writers/ada' } });

        await fireEvent.click(screen.getByTitle('Remove reference'));

        expect(onchanged).toHaveBeenCalledWith(null);
    });

    it('points out a document which does not exist', () => {
        renderSelect({ value: { path: 'writers/nobody' } });

        expect(screen.getByText('Document not found')).toBeTruthy();
    });

    it('offers no list without a collection path', () => {
        renderSelect({ path: undefined });

        const button = screen.getByTitle<HTMLButtonElement>('Set the collection path in the schema to select a document');

        expect(button.disabled).toBe(true);
    });
});
