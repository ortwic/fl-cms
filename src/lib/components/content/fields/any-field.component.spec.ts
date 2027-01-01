import { GeoPoint } from 'firebase/firestore';
import { vi, describe, it, expect, beforeAll } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import '../../../extensions/array.extension';

vi.mock('../../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../../common/ui/CodeEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../../common/ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));

import AnyField from './AnyField.svelte';
import { HELPER_ID } from '../../../models/content.type';

function renderMissing(property: object) {
    const onchanged = vi.fn();
    renderRune(AnyField as any, { name: 'field', property, value: undefined, onchanged });
    return onchanged;
}

const element = (selector: string) => document.querySelector<HTMLInputElement>(selector);

describe('AnyField with a missing value', () => {
    beforeAll(stubDomApis);

    it('shows the fields of a map and reports only what was entered', async () => {
        const onchanged = renderMissing({ dataType: 'map', properties: { n: { dataType: 'string' } } });

        expect(document.body.textContent).not.toContain('Missing data node');
        expect(onchanged).not.toHaveBeenCalled();

        await fireEvent.input(element('input[type=text]')!, { target: { value: 'a' } });
        await fireEvent.blur(element('input[type=text]')!);

        expect(onchanged).toHaveBeenCalledWith({ n: 'a' }, true);
    });

    it.each([
        ['number list', { dataType: 'array', of: { dataType: 'number' }, sortable: true }],
        ['map list', { dataType: 'array', of: { dataType: 'map', properties: {} } }],
        ['block set', { dataType: 'array', oneOf: { properties: { text: { dataType: 'string' } } } }],
        ['set', { dataType: 'set', oneOf: { properties: { text: { dataType: 'string' } } } }],
    ])('shows an empty %s instead of loading', (_, property) => {
        const onchanged = renderMissing(property);

        expect(element('[title="Add element"]')).not.toBeNull();
        expect(onchanged).not.toHaveBeenCalled();
    });

    // a normal set, not the content area
    it('adds the first item of a missing set with an id', async () => {
        const onchanged = renderMissing({ dataType: 'set', oneOf: { properties: { memo: { dataType: 'string' } } } });

        await fireEvent.click(element('[title="Add element"]')!);
        await fireEvent.click(document.querySelector('.popup-menu button')!);

        expect(onchanged).toHaveBeenCalledWith([{ type: 'memo', value: '', [HELPER_ID]: expect.any(Number) }], true);
    });
});

describe('AnyField with nested containers', () => {
    beforeAll(stubDomApis);

    it.each([
        ['open', 'Collapse', 8],
        ['collapsed', 'Expand', 9],
    ])('shows an inner map %s with %s fields', (_, caption, count) => {
        const fields = Object.fromEntries(Array.from({ length: count }, (_, i) => [`n${i}`, { dataType: 'string' }]));
        const property = { dataType: 'map', properties: { inner: { dataType: 'map', properties: fields } } };

        renderRune(AnyField as any, { name: 'field', property, value: { inner: { n0: 'abc' } }, onchanged: vi.fn() });

        expect(screen.getByRole('button', { name: caption })).toBeTruthy();
    });
});

describe('AnyField stores the type of the property', () => {
    beforeAll(stubDomApis);

    it.each([
        [{ dataType: 'number' }, 'input[type=number]', '42', 42],
        [{ dataType: 'number' }, 'input[type=number]', '', null],
        [{ dataType: 'date' }, 'input[type=datetime-local]', '2026-01-02T10:11', new Date('2026-01-02T10:11Z')],
    ])('reports %o from %s', async (property, selector, text, expected) => {
        const onchanged = vi.fn();
        const value = property.dataType === 'number' ? 1 : null;
        renderRune(AnyField as any, { name: 'field', property, value: text ? value : 1, onchanged });
        const input = element(selector) as HTMLInputElement;

        await fireEvent.input(input, { target: { value: text } });
        await fireEvent.blur(input);

        expect(onchanged).toHaveBeenCalledWith(expected, true);
    });

    it('reports the choice of a number as number', async () => {
        const onchanged = vi.fn();
        const property = { dataType: 'number', enumValues: [{ id: 1, label: 'one' }, { id: 2, label: 'two' }] };
        renderRune(AnyField as any, { name: 'field', property, value: 1, onchanged });

        await fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });

        expect(onchanged).toHaveBeenCalledWith(2, true);
    });
});

describe('AnyField with a position', () => {
    beforeAll(stubDomApis);

    it.each([
        ['48.2, 16.37', new GeoPoint(48.2, 16.37)],
        ['', null],
    ])('reports "%s" as %o', async (text, expected) => {
        const onchanged = vi.fn();
        renderRune(AnyField as any, { name: 'field', property: { dataType: 'geopoint' }, value: new GeoPoint(1, 2), onchanged });
        const input = element('input[type=text]')!;

        await fireEvent.input(input, { target: { value: text } });
        await fireEvent.blur(input);

        expect(onchanged).toHaveBeenCalledWith(expected, true);
    });

    it('keeps the stored position when the input is no position', async () => {
        const onchanged = vi.fn();
        renderRune(AnyField as any, { name: 'field', property: { dataType: 'geopoint' }, value: new GeoPoint(1, 2), onchanged });

        await fireEvent.input(element('input[type=text]')!, { target: { value: 'Athens' } });
        await fireEvent.blur(element('input[type=text]')!);

        expect(onchanged).not.toHaveBeenCalled();
        expect(element('input[type=text]')!.value).toBe('1, 2');
    });
});
