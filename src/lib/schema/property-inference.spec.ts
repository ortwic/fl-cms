import { describe, it, expect } from 'vitest';
import { initializeApp } from 'firebase/app';
import { doc, getFirestore, GeoPoint, Timestamp } from 'firebase/firestore';
import { inferProperties } from './property-inference';

const firestore = getFirestore(initializeApp({ projectId: 'inference' }, 'inference'));

function documentsWith(field: string, ...values: unknown[]) {
    return values.map(value => ({ [field]: value }));
}

describe('inferProperties', () => {
    it.each([
        ['string', 'text'],
        ['number', 1],
        ['boolean', true],
        ['date', Timestamp.fromMillis(0)],
        ['geopoint', new GeoPoint(1, 2)],
        ['reference', doc(firestore, 'authors/ada')],
        ['map', { city: 'Vienna' }],
        ['array', ['text']],
    ])('infers the data type %s', async (dataType, value) => {
        const documents = documentsWith('field', value);

        const properties = await inferProperties(documents);

        expect(properties.field.dataType).toBe(dataType);
    });

    it('takes the most frequent data type of mixed values', async () => {
        const documents = documentsWith('field', 1, 2, 'three');

        const properties = await inferProperties(documents);

        expect(properties.field.dataType).toBe('number');
    });

    it('infers the data type of list items', async () => {
        const documents = documentsWith('ratings', [1, 2], [3]);

        const properties = await inferProperties(documents);

        expect(properties.ratings).toMatchObject({ dataType: 'array', of: { dataType: 'number' } });
    });

    it('takes the path of a reference from the referenced documents', async () => {
        const documents = documentsWith('author', doc(firestore, 'authors/ada'), doc(firestore, 'authors/alan'));

        const properties = await inferProperties(documents);

        expect(properties.author).toMatchObject({ path: 'authors' });
    });

    it.each([
        ['title', 'Title'],
        ['createdAt', 'Created At'],
        ['first_name', 'First Name'],
    ])('names the key %s "%s"', async (key, name) => {
        const documents = documentsWith(key, 'text');

        const properties = await inferProperties(documents);

        expect(properties[key].name).toBe(name);
    });

    it('infers a url', async () => {
        const documents = documentsWith('website', 'https://example.org', 'https://example.com');

        const properties = await inferProperties(documents);

        expect(properties.website).toMatchObject({ dataType: 'url', url: true });
    });

    it('keeps an email as a string without email flag', async () => {
        const documents = documentsWith('contact', 'ada@example.org', 'ada@example.org', 'ada@example.org',
            'ada@example.org', 'ada@example.org', 'ada@example.org', 'ada@example.org');

        const properties = await inferProperties(documents);

        expect(properties.contact.dataType).toBe('string');
        expect(properties.contact).not.toHaveProperty('email');
        expect(properties.contact).not.toHaveProperty('enumValues');
    });

    it('infers an image file with its storage path', async () => {
        const documents = documentsWith('cover', 'images/a.png', 'images/b.jpg');

        const properties = await inferProperties(documents);

        expect(properties.cover).toMatchObject({
            dataType: 'file',
            preview: 'image',
            storage: { acceptedFiles: ['image/*'], storagePath: 'images' },
        });
    });

    it.each([
        ['audio/*', 'media/a.mp3'],
        ['video/*', 'media/a.mp4'],
    ])('infers a file accepting %s without image preview', async (fileType, path) => {
        const documents = documentsWith('media', path);

        const properties = await inferProperties(documents);

        expect(properties.media).toMatchObject({ dataType: 'file', storage: { acceptedFiles: [fileType] } });
        expect(properties.media).not.toHaveProperty('preview');
    });

    it('does not infer a url if only few documents have one', async () => {
        const documents = [...documentsWith('website', 'https://example.org'), {}, {}];

        const properties = await inferProperties(documents);

        expect(properties.website.dataType).toBe('string');
    });

    it('infers a url with a lower minimum match ratio', async () => {
        const documents = [...documentsWith('website', 'https://example.org'), {}, {}];

        const properties = await inferProperties(documents, { minMatchRatio: 0.3 });

        expect(properties.website.dataType).toBe('url');
    });

    it('infers choices sorted by label from repeated values', async () => {
        const documents = documentsWith('status', 'published', 'draft', 'published', 'draft', 'published', 'draft',
            'published');

        const properties = await inferProperties(documents);

        expect(properties.status).toMatchObject({
            enumValues: [{ id: 'draft', label: 'Draft' }, { id: 'published', label: 'Published' }],
        });
    });

    it.each([false, 0, ''])('requires a field which every document has, also with %o', async value => {
        const documents = documentsWith('field', value, value);

        const properties = await inferProperties(documents);

        expect(properties.field.validation).toEqual({ required: true });
    });

    it.each([
        ['missing', {}],
        ['null', { field: null }],
    ])('does not require a field which is %s in a document', async (_, other) => {
        const documents = [{ field: 'text' }, other];

        const properties = await inferProperties(documents);

        expect(properties.field).not.toHaveProperty('validation');
    });

    it('infers urls, files and choices inside maps', async () => {
        const statuses = ['published', 'draft', 'published', 'draft', 'published', 'draft', 'published'];
        const documents = documentsWith('meta', ...statuses.map(status => (
            { website: 'https://example.org', cover: 'images/a.png', status }
        )));

        const properties = await inferProperties(documents);

        expect(properties.meta).toMatchObject({
            properties: {
                website: { dataType: 'url' },
                cover: { dataType: 'file' },
                status: { enumValues: expect.any(Array) },
            },
        });
    });

    it('does not make long ids read only', async () => {
        const documents = documentsWith('owner', 'a'.repeat(28));

        const properties = await inferProperties(documents);

        expect(properties.owner).not.toHaveProperty('readOnly');
    });
});
