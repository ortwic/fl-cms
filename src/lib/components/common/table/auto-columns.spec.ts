import { describe, it, expect, vi } from 'vitest';
import { prepareColumnDefinitions } from './auto-columns';

vi.mock('../../../stores/storage/storage.service', async () => {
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
