import { vi, describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, cleanup } from '@testing-library/svelte';
import { doc, getDocFromServer, setDoc, type Firestore } from 'firebase/firestore';
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { of } from 'rxjs';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { setupTestEnvironment } from '../../../../tests/firebase.setup';
import { renderRune } from '../../../../tests/render';
import '../../../extensions/array.extension';
import { ContentService } from '../../../services/project/content.service';
import { DocumentStore } from '../../../services/project/document.service';

vi.mock('../../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../../common/ui/CodeEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../../common/ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));

import Document from './Document.svelte';

const COLLECTION = 'persistence';
const text = { dataType: 'string' };
const list = { dataType: 'array', of: { dataType: 'map', properties: { n: text } } };
const added = expect.objectContaining({ n: '' });

// [name, schema properties, stored document, path to the array in that document]
const cases: [string, object, object, (string | number)[]][] = [
    ['document field', { list }, { list: [{ n: 'a' }] }, ['list']],
    ['map field', { meta: { dataType: 'map', properties: { list } } }, { meta: { list: [{ n: 'a' }] } }, ['meta', 'list']],
    [
        'content section',
        { content: { dataType: 'set', oneOf: { properties: { items: list } } } },
        { content: [{ type: 'items', value: [{ n: 'a' }] }] },
        ['content', 0, 'value'],
    ],
    [
        'map in content section',
        { content: { dataType: 'set', oneOf: { properties: { box: { dataType: 'map', properties: { list } } } } } },
        { content: [{ type: 'box', value: { list: [{ n: 'a' }] } }] },
        ['content', 0, 'value', 'list'],
    ],
    [
        'nested array in content section',
        { content: { dataType: 'set', oneOf: { properties: { items: { dataType: 'array', of: { dataType: 'map', properties: { list } } } } } } },
        { content: [{ type: 'items', value: [{ list: [{ n: 'a' }] }] }] },
        ['content', 0, 'value', 0, 'list'],
    ],
];

describe('document view persists array changes', () => {
    let testEnv: RulesTestEnvironment;
    let firestore: Firestore;

    beforeAll(stubDomApis);

    beforeEach(async () => {
        testEnv = await setupTestEnvironment('fl-cms-test-documents');
        await testEnv.clearFirestore();
        firestore = testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
    });

    afterEach(async () => {
        cleanup();
        await testEnv?.clearFirestore();
        await testEnv?.cleanup();
    });

    async function renderDocument(properties: object, data: object) {
        await setDoc(doc(firestore, COLLECTION, 'doc'), data);
        const schema = { id: COLLECTION, path: COLLECTION, name: 'Test', properties } as any;
        const service = new ContentService(new DocumentStore<any>(firestore, COLLECTION), schema, 'doc');
        renderRune(Document as any, { contentService$: of(service), path: `${COLLECTION}/doc` });
        await waitFor(() => expect(document.querySelector('.card.new button')).not.toBeNull());
    }

    // reads from the server, so that the local cache cannot satisfy the assertion
    async function storedValue(path: (string | number)[]) {
        const snapshot = await getDocFromServer(doc(firestore, COLLECTION, 'doc'));
        return path.reduce((node: any, key) => node?.[key], snapshot.data() as any);
    }

    it.each(cases)('stores an element added to an array (%s)', async (_, properties, data, path) => {
        await renderDocument(properties, data);

        await fireEvent.click(document.querySelector('.card.new button')!);

        await waitFor(async () => expect(await storedValue(path)).toEqual([expect.anything(), added]));
    });

    async function enter(shownValue: string, newValue: string) {
        const input = screen.getByDisplayValue(shownValue);
        await fireEvent.input(input, { target: { value: newValue } });
        await fireEvent.keyDown(input, { key: 'Enter' });
    }

    it('keeps the sibling values when a map in a list in a block is changed', async () => {
        const group = { dataType: 'map', properties: { title: text, items: list } };
        const content = [{ type: 'group', value: { title: 'kept', items: [{ n: 'first' }, { n: 'second' }] } }];
        await renderDocument({ content: { dataType: 'set', oneOf: { properties: { group } } } }, { content });

        await enter('second', 'changed');

        await waitFor(async () => expect(await storedValue(['content', 0, 'value'])).toEqual(
            { title: 'kept', items: [{ n: 'first' }, { n: 'changed' }] },
        ));
    });

    it('keeps the sibling values when a field in a map is changed', async () => {
        const meta = { dataType: 'map', properties: { author: text, note: text, list } };
        await renderDocument({ meta }, { meta: { author: 'first', note: 'kept', list: [] } });

        await enter('first', 'changed');

        await waitFor(async () => expect(await storedValue(['meta'])).toEqual({ author: 'changed', note: 'kept', list: [] }));
    });

    it('removes an element from a list', async () => {
        await renderDocument({ list }, { list: [{ n: 'a' }, { n: 'b' }] });

        await fireEvent.click(screen.getAllByTitle('Remove')[0]);

        await waitFor(async () => expect(await storedValue(['list'])).toEqual([{ n: 'b' }]));
    });

    it('removes a content section', async () => {
        const content = [{ type: 'items', value: [{ n: 'a' }] }, { type: 'items', value: [{ n: 'b' }] }];
        await renderDocument({ content: { dataType: 'set', oneOf: { properties: { items: list } } } }, { content });

        await fireEvent.click(screen.getAllByTitle('Edit section')[0]);
        await fireEvent.click(screen.getByText('remove'));

        await waitFor(async () => expect(await storedValue(['content'])).toEqual([content[1]]));
    });

    it('removes an entry from a key-value map', async () => {
        // jsdom has no layout, without a height Tabulator renders no rows
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 24 });
        try {
            const labels = { dataType: 'map', keyValue: true };
            // the list is only there because `renderDocument` waits for one
            await renderDocument({ labels, list }, { labels: { color: 'red', size: 'big' }, list: [] });
            await waitFor(() => expect(screen.getAllByTitle('Remove element')).toHaveLength(2));

            await fireEvent.click(screen.getAllByTitle('Remove element')[0]);

            await waitFor(async () => expect(await storedValue(['labels'])).toEqual({ size: 'big' }));
        } finally {
            delete (HTMLElement.prototype as any).clientHeight;
            delete (HTMLElement.prototype as any).offsetHeight;
        }
    });
});
