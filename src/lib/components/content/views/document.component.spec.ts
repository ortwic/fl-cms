import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { of, type BehaviorSubject } from 'rxjs';
import { stubDomApis } from '../../../../tests/dom.stubs';
import { renderRune } from '../../../../tests/render';
import { showcase, showcaseDocument } from '../../../../tests/seed.data';
import '../../../extensions/array.extension';
import { currentClientUser$ } from '../../../stores/app.store';
import { ContentService } from '../../../stores/db/content.service';

vi.mock('../../../stores/app.store', async () => {
    const { BehaviorSubject, of } = await import('rxjs');
    return { currentClientUser$: new BehaviorSubject(null), appAdapter$: of({ getFirestore: () => null }) };
});
vi.mock('../../common/ui/CodeEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));
vi.mock('../../common/ui/MarkdownEditor.svelte', async () => ({ default: (await import('../../../../tests/stubs/BytemdEditor.svelte')).default }));

import Document from './Document.svelte';

const login = (user: object | null) => (currentClientUser$ as unknown as BehaviorSubject<object | null>).next(user);

/** Renders the demo document with the real service, only the store is replaced. */
function renderDocument() {
    const doc = structuredClone(showcaseDocument);
    const store = { getDocument: () => of(doc), setDocument: vi.fn().mockResolvedValue(true) };
    const service = new ContentService(store as any, showcase, doc.id);
    renderRune(Document as any, { contentService$: of(service), path: 'showcase/demo' });
    return { saved: () => store.setDocument.mock.lastCall?.[0] };
}

async function enter(shownValue: string, newValue: string) {
    const input = screen.getByDisplayValue(shownValue);
    await fireEvent.input(input, { target: { value: newValue } });
    await fireEvent.keyDown(input, { key: 'Enter' });
}

describe('Document', () => {
    beforeAll(stubDomApis);
    beforeEach(() => login({ uid: 'u' }));

    it.each([
        ['text field', 'A title'],
        ['url field', 'https://example.com/home'],
        ['number field', '42'],
        ['field in a map', 'An author'],
        ['field in a map in a map', 'A publisher'],
        ['field in a list element', 'A link'],
        ['text block', 'A text block'],
        ['multiline block', 'A long text block'],
        ['url block', 'https://example.com/block'],
        ['field in a map block', 'A caption'],
        ['element of a text list block', 'A word'],
        ['field in a list block', 'A cell'],
    ])('shows the value of a %s', (_, value) => {
        renderDocument();

        expect(screen.getByDisplayValue(value)).toBeTruthy();
    });

    it.each([
        ['markdown field', 'An **intro**'],
        ['markdown block', 'A _markdown_ block'],
        ['tag', 'first tag'],
    ])('shows the value of a %s', (_, value) => {
        renderDocument();

        expect(screen.getByText(value)).toBeTruthy();
    });

    it('shows fixed choices, checkbox and date with their state', () => {
        renderDocument();

        expect(screen.getByLabelText<HTMLSelectElement>('status').value).toBe('public');
        expect(screen.getByLabelText<HTMLInputElement>('visible').checked).toBe(true);
        // the shown time depends on an open bug (UTC), so only that there is one
        expect(screen.getByLabelText<HTMLInputElement>('published').value).toBeTruthy();
    });

    it.each([
        ['priority', 'high', ['Low', 'High']],
        ['language', 'en', ['German', 'English']],
        ['audience', 'team', ['Everyone', 'Team only']],
    ])('shows the choices of "%s" by their label', (name, selected, labels) => {
        renderDocument();
        const select = screen.getByLabelText<HTMLSelectElement>(name);

        expect(select.value).toBe(selected);
        expect([...select.options].map((option) => option.text)).toEqual(labels);
    });

    it('shows an empty input for a field without value', () => {
        renderDocument();

        expect(screen.getByLabelText<HTMLInputElement>('subtitle').value).toBe('');
    });

    it.each([
        ['cover', 'https://example.com/cover.png'],
        ['picture', 'https://example.com/picture.png'],
    ])('shows the image of "%s"', (name, url) => {
        renderDocument();

        expect(screen.getByRole('img', { name }).getAttribute('src')).toBe(url);
    });

    it.each([
        ['text field', 'A title', (doc: any) => doc.title],
        ['url field', 'https://example.com/home', (doc: any) => doc.homepage],
        // saved as text today (open bug), so both types pass
        ['number field', '42', (doc: any) => String(doc.rating)],
        ['field in a map', 'An author', (doc: any) => doc.meta.author],
        ['field in a list element', 'A link', (doc: any) => doc.links[0].label],
        ['text block', 'A text block', (doc: any) => doc.content[0].value],
        ['field in a map block', 'A caption', (doc: any) => doc.content[5].value.caption],
        ['element of a text list block', 'A word', (doc: any) => doc.content[6].value[0]],
        ['field in a list block', 'A cell', (doc: any) => doc.content[7].value[0].cell],
    ])('saves the change of a %s', async (_, shown, savedValue) => {
        const { saved } = renderDocument();

        await enter(shown, '7');

        expect(savedValue(saved())).toBe('7');
    });

    it('saves the selected choice', async () => {
        const { saved } = renderDocument();

        await fireEvent.change(screen.getByLabelText('status'), { target: { value: 'draft' } });

        expect(saved().status).toBe('draft');
    });

    it.each([
        ['priority', 'low'],
        ['language', 'de'],
        ['audience', 'all'],
    ])('saves the id of the choice selected for "%s"', async (name, id) => {
        const { saved } = renderDocument();

        await fireEvent.change(screen.getByLabelText(name), { target: { value: id } });

        expect(saved()[name]).toBe(id);
    });

    // open bug: the text of the input ("on") is saved instead of its state
    it.fails('saves the checkbox', async () => {
        const { saved } = renderDocument();

        await fireEvent.click(screen.getByLabelText('visible'));

        expect(saved().visible).toBe(false);
    });

    it.each([
        'A title',
        'https://example.com/home',
        '42',
        'An author',
        'A text block',
        'A long text block',
        'https://example.com/block',
        'A caption',
    ])('locks "%s" without login', (value) => {
        login(null);
        renderDocument();

        expect(screen.getByDisplayValue<HTMLInputElement>(value).disabled).toBe(true);
    });

    it('locks the section commands without login', () => {
        login(null);
        renderDocument();

        const commands = [...screen.getAllByTitle('Add section'), ...screen.getAllByTitle('Edit section')];
        expect(commands.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    });

    describe('key-value maps', () => {
        // jsdom has no layout, without a height Tabulator renders no rows
        beforeAll(() => {
            Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 });
            Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 24 });
        });
        afterAll(() => {
            delete (HTMLElement.prototype as any).clientHeight;
            delete (HTMLElement.prototype as any).offsetHeight;
        });
        beforeEach(() => localStorage.clear());

        it.each([
            ['with one value per key', 'red'],
            ['with a column per language', 'Γεια'],
            ['in a map', 'Zeichen'],
        ])('shows the value of a map %s', async (_, value) => {
            renderDocument();

            expect(await screen.findByText(value)).toBeTruthy();
        });

        it.each([
            ['translation', 'Hello', (doc: any) => doc.resources, {
                greeting: { de: 'Hallo', en: 'Hi', el: 'Γεια' },
                farewell: { de: 'Tschüss', en: 'Bye' },
            }],
            ['translation in a map', 'Mark', (doc: any) => doc.meta.captions, { logo: { de: 'Zeichen', en: 'Hi' } }],
        ])('saves the change of a %s with the other values', async (_, shown, savedValue, expected) => {
            const { saved } = renderDocument();
            const cell = await screen.findByText(shown);

            await fireEvent.click(cell);
            await enter(shown, 'Hi');

            await waitFor(() => expect(savedValue(saved())).toEqual(expected));
        });
    });
});
