import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import ReferenceSelect from './ReferenceSelect.svelte';

vi.mock('../../../services/project/firestore.helper', async () => {
    const { of } = await import('rxjs');
    const { initializeApp } = await import('firebase/app');
    const { getFirestore } = await import('firebase/firestore');
    const { referencedDocuments, users, websites } = await import('../../../../tests/seed.data');
    const listDocuments = (path: string) => Object.entries(referencedDocuments)
        .filter(([key]) => key.slice(0, key.lastIndexOf('/')) === path)
        .map(([key, document]) => ({ ...document, id: key.slice(path.length + 1) }));
    const createStore = (path: string) => ({
        path,
        countDocuments: () => of(listDocuments(path).length),
        getDocuments: () => of(listDocuments(path)),
        getDocument: (id: string) => of(listDocuments(path).find((document) => document.id === id)),
    });
    const flatten = (collection: any, parent?: any): any[] =>
        [{ ...collection, parent }, ...collection.subcollections.flatMap((child: any) => flatten(child, collection))];
    const collections = [websites, users].flatMap((collection) => flatten(collection));
    // the seed has no preview property, which names the documents of the users
    collections.find(({ path }) => path === 'users').properties = { name: { dataType: 'string', showInPreview: true } };
    return {
        currentFirestore$: of(getFirestore(initializeApp({ projectId: 'demo-reference' }))),
        createDocumentStore: (path: string) => of(createStore(path)),
        createSchemaStore: () => of({
            collections$: of(collections),
            getCollectionFromFullPath: (path: string) => {
                const schemaPath = path.split('/').filter((_, i) => i % 2 === 0).join('/');
                return of(collections.find((collection) => collection.path === schemaPath));
            },
        }),
    };
});

function renderSelect(props: object = {}) {
    const onchanged = vi.fn();
    renderRune(ReferenceSelect as any, { value: null, onchanged, ...props });
    return onchanged;
}

const referenceTo = (path: string) => expect.objectContaining({ path });
const open = () => fireEvent.click(screen.getByTitle('Select document'));
const choose = (text: string) => fireEvent.click(screen.getByText(text));

describe('ReferenceSelect', () => {
    beforeAll(stubDomApis);

    it('leads through the parent document to a document of a subcollection', async () => {
        const onchanged = renderSelect({ path: 'websites/authors', previewProperties: ['name'] });
        await open();

        await choose('main');
        await choose('Alan Turing');

        expect(onchanged).toHaveBeenCalledWith(referenceTo('websites/main/authors/alan'));
    });

    it('leads through the collections without a path', async () => {
        const onchanged = renderSelect();
        await open();

        await choose('users');
        await choose('Grace Hopper');

        expect(onchanged).toHaveBeenCalledWith(referenceTo('users/grace'));
    });

    it('goes back to the collections', async () => {
        renderSelect();
        await open();
        await choose('users');

        await choose('Back');

        expect(screen.getByText('websites')).toBeTruthy();
    });

    it('filters the documents', async () => {
        renderSelect({ path: 'websites/main/authors', previewProperties: ['name'] });
        await open();

        await fireEvent.input(screen.getByLabelText('Search'), { target: { value: 'alan' } });

        expect(screen.queryByText('Ada Lovelace')).toBeNull();
        expect(screen.getByText('Alan Turing')).toBeTruthy();
        expect(screen.queryByText('Back')).toBeNull();
    });

    it('offers a selection for a path stored as text', async () => {
        renderSelect({ path: 'websites/authors', previewProperties: ['name'], value: 'websites/main/authors/ada' });

        await open();

        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.getByText('Alan Turing')).toBeTruthy();
    });

    it('removes the reference', async () => {
        const onchanged = renderSelect({ value: 'users/grace' });

        await fireEvent.click(screen.getByTitle('Remove reference'));

        expect(onchanged).toHaveBeenCalledWith(null);
    });

    it('points out a document which does not exist', () => {
        renderSelect({ value: 'users/nobody' });

        expect(screen.getByText('Document not found')).toBeTruthy();
    });
});
