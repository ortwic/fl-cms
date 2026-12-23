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

import Section from './Section.svelte';

const string = { dataType: 'string' };
const map = { dataType: 'map', properties: { child: string } };
const shows = (value: string, tag = 'INPUT') => () => expect(screen.getByDisplayValue(value).tagName).toBe(tag);

describe('Section', () => {
    beforeAll(stubDomApis);

    it.each([
        ['string', string, 'a', shows('a')],
        ['multiline string', { dataType: 'string', multiline: true }, 'long', shows('long', 'TEXTAREA')],
        ['markdown', { dataType: 'string', markdown: true }, 'a', () => expect(screen.getByText('insert image')).toBeTruthy()],
        ['url', { dataType: 'url', url: true }, 'https://example.com', shows('https://example.com')],
        ['image', { dataType: 'file', preview: 'image', storage: { storagePath: '/' } }, 'https://example.com/a.png',
            () => expect(screen.getByTitle('Select image')).toBeTruthy()],
        ['map', map, { child: 'in map' }, shows('in map')],
        ['list of texts', { dataType: 'array', of: string }, ['in list'], shows('in list')],
        ['list of maps', { dataType: 'array', of: map }, [{ child: 'deep' }], shows('deep')],
    ])('shows the input for a %s block', (_, property, value, expectInput) => {
        renderRune(Section as any, { type: 'block', property, value });

        expectInput();
    });
});
