import { describe, it, expect, vi } from 'vitest';
import { DocumentReference, GeoPoint } from 'firebase/firestore';
import { within } from '@testing-library/svelte';
import { prepareColumnDefinitions } from './auto-columns';

vi.mock('../../../services/project/storage.service', async () => {
    const { of } = await import('rxjs');
    return { currentStorage$: of({ getFileUrl: async (path: string) => `https://files.test/${path}` }) };
});

function formatCell(property: object, value: unknown) {
    const schema = { properties: { field: property } };
    const [column] = prepareColumnDefinitions(schema as never, {} as never);
    const element = document.createElement('div');
    const cell = { getValue: () => value, getElement: () => element };
    return (column.formatter as (cell: unknown) => HTMLElement)(cell);
}

describe('table preview of url and file columns', () => {
    it('links a web address with its domain', () => {
        const link = formatCell({ dataType: 'url' }, 'https://host.test/about') as HTMLAnchorElement;

        expect(link.href).toBe('https://host.test/about');
        expect(link.textContent?.trim()).toBe('host.test');
        expect(link.rel).toBe('noopener noreferrer');
    });

    it('resolves the path of a file in the storage', async () => {
        const link = formatCell({ dataType: 'file' }, 'docs/a.pdf') as HTMLAnchorElement;

        expect(link.textContent?.trim()).toBe('a.pdf');
        await vi.waitFor(() => expect(link.href).toBe('https://files.test/docs/a.pdf'));
    });

    it.each(['javascript:alert(1)', '<img src=x onerror=alert(1)>', 'about'])('shows "%s" as plain text', (value) => {
        const cell = formatCell({ dataType: 'url' }, value);

        expect(cell.tagName).toBe('SPAN');
        expect(cell.children).toHaveLength(0);
        expect(cell.textContent).toBe(value);
    });
});

describe('table preview of maps', () => {
    const attack = '<img src="x" onerror="alert(1)">';

    it('shows a text value as text', () => {
        const cell = formatCell({ dataType: 'map', properties: { n: { dataType: 'string' } } }, { n: attack });

        expect(within(cell).queryByRole('img')).toBeNull();
        expect(cell.textContent).toBe(`n: ${attack}`);
    });

    it('shows a key as text', () => {
        const cell = formatCell({ dataType: 'map' }, { [attack]: 'a' });

        expect(within(cell).queryByRole('img')).toBeNull();
    });

    it('renders markdown without scripts', () => {
        const property = { dataType: 'map', properties: { m: { dataType: 'string', markdown: true } } };

        const cell = formatCell(property, { m: `**bold** ${attack} [go](javascript:alert(1)) <script>x</script>` });

        expect(cell.querySelector('strong')?.textContent).toBe('bold');
        expect(cell.querySelector('[onerror], script, [href^="javascript:"]')).toBeNull();
    });
});

describe('table preview of positions and references', () => {
    // a real reference links to its database, which links back
    const referenceTo = (path: string) => {
        const reference = Object.create(DocumentReference.prototype);
        Object.defineProperty(reference, 'path', { value: path });
        reference.self = reference;
        return reference;
    };

    it.each([
        ['a position', { dataType: 'geopoint' }, new GeoPoint(1, 2), '1, 2'],
        ['a reference', { dataType: 'reference' }, referenceTo('writers/ada'), 'writers/ada'],
        ['a reference in a map', { dataType: 'map' }, { by: referenceTo('writers/ada') }, 'by: writers/ada'],
    ])('shows %s as text', (_, property, value, expected) => {
        const cell = formatCell(property, value);

        expect(cell.textContent).toBe(expected);
    });
});
