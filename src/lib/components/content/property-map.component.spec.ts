import { vi, describe, it, expect, beforeAll } from 'vitest';
import { screen } from '@testing-library/svelte';
import { stubDomApis } from '../../../tests/dom.stubs';
import { renderRune } from '../../../tests/render';
import '../../extensions/array.extension';

vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../ui/CodeEditor.svelte', async () => ({ default: (await import('../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../tests/stubs/BytemdEditor.svelte')).default }));

import PropertyMap from './PropertyMap.svelte';

const string = { dataType: 'string' };
const storage = { storagePath: '/' };
const input = (type: string) => () => expect(screen.getByLabelText('field')).toHaveProperty('type', type);
const shows = (value: string) => () => expect(screen.getByDisplayValue(value)).toBeTruthy();

describe('PropertyMap', () => {
    beforeAll(stubDomApis);

    it.each([
        ['string', string, 'a', input('text')],
        ['markdown', { dataType: 'string', markdown: true }, 'a', () => expect(screen.getByText('insert image')).toBeTruthy()],
        ['fixed choices', { dataType: 'string', enumValues: ['a', 'b'] }, 'b', input('select-one')],
        ['url', { dataType: 'url', url: true }, 'https://example.com', input('url')],
        ['number', { dataType: 'number' }, 1, input('number')],
        ['boolean', { dataType: 'boolean' }, true, input('checkbox')],
        ['date', { dataType: 'date' }, { seconds: 0, nanoseconds: 0 }, input('datetime-local')],
        ['image', { dataType: 'file', preview: 'image', storage }, 'https://example.com/a.png',
            () => expect(screen.getByTitle('Select image')).toBeTruthy()],
        ['map', { dataType: 'map', properties: { child: string } }, { child: 'in map' }, shows('in map')],
        ['key-value map', { dataType: 'map', keyValue: true }, { color: 'red' },
            () => expect(screen.getByTitle('Add element')).toBeTruthy()],
        ['list of texts', { dataType: 'array', of: string }, ['tag'], () => expect(screen.getByText('tag')).toBeTruthy()],
        ['list of maps', { dataType: 'array', of: { dataType: 'map', properties: { child: string } } },
            [{ child: 'in list' }], shows('in list')],
        ['block set', { dataType: 'set', oneOf: { properties: { text: string } } },
            [{ type: 'text', value: 'in set' }], shows('in set')],
    ])('shows the input for %s', (_, property, value, expectInput) => {
        renderRune(PropertyMap as any, { document: { field: value }, properties: { field: property } });

        expectInput();
    });
});
