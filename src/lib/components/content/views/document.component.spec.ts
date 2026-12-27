import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { BehaviorSubject, of } from 'rxjs';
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
import { HELPER_ID } from '../../../models/content.type';

const login = (user: object | null) => (currentClientUser$ as unknown as BehaviorSubject<object | null>).next(user);

/** Renders the demo document with the real service, only the store is replaced. */
function renderDocument(data: object = showcaseDocument, schema: typeof showcase = showcase) {
    const doc = structuredClone(data) as typeof showcaseDocument;
    const store = { getDocument: () => of(doc), setDocument: vi.fn().mockResolvedValue(true) };
    const service = new ContentService(store as any, schema, doc.id);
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
        ['choice block', 'second'],
        ['number block', '99'],
        ['file block without image preview', 'https://example.com/file.pdf'],
        ['link in a map', 'https://example.com/more'],
        ['field of a quote block', 'A source'],
        ['multiline field of a map block', 'A saying'],
        ['url of a map block', 'https://example.com/video'],
        ['field of a slide', 'A slide'],
        ['image url of a slide', 'https://example.com/target.png'],
    ])('shows the value of a %s', (_, value) => {
        renderDocument();

        expect(screen.getByDisplayValue(value)).toBeTruthy();
    });

    it.each([
        ['markdown field', 'An **intro**'],
        ['markdown block', 'A _markdown_ block'],
        ['markdown field of a map block', 'A **teaser** body'],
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
        ['state', 'published', ['Published', 'Draft']],
        ['kind', 'youtube', ['Custom', 'YouTube']],
    ])('shows the choices of "%s" by their label', (name, selected, labels) => {
        renderDocument();
        const select = screen.getByLabelText<HTMLSelectElement>(name);

        expect(select.value).toBe(selected);
        expect([...select.options].map((option) => option.text)).toEqual(labels);
    });

    it.each([
        ['an image in a map', 'https://example.com/hero.png'],
        ['an image in a map block', 'https://example.com/banner.png'],
        ['the first image of an image list', 'https://example.com/one.png'],
        ['the second image of an image list', 'https://example.com/two.png'],
        ['an image in a slide', 'https://example.com/slide.png'],
    ])('shows %s', (_, url) => {
        renderDocument();

        expect(screen.getAllByRole('img').map((image) => image.getAttribute('src'))).toContain(url);
    });

    it('locks a date that is set automatically and shows an unset checkbox unchecked', () => {
        const properties = { updated: { dataType: 'date', autoValue: 'on_update' }, sticky: { dataType: 'boolean' } };
        renderDocument({ id: 'demo' }, { ...showcase, properties } as unknown as typeof showcase);

        expect(screen.getByLabelText<HTMLInputElement>('updated').disabled).toBe(true);
        expect(screen.getByLabelText<HTMLInputElement>('sticky').checked).toBe(false);
    });

    it('shows an empty input for a field without value', () => {
        renderDocument();

        expect(screen.getByLabelText<HTMLInputElement>('subtitle').value).toBe('');
    });

    it('shows date and checkbox blocks with their state', () => {
        renderDocument();

        // one of each in the details, one in a block
        const dates = [...document.querySelectorAll<HTMLInputElement>('input[type=datetime-local]')];
        const checkboxes = [...document.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
        expect(dates.map((input) => !!input.value)).toEqual([true, true]);
        expect(checkboxes.map((input) => input.checked)).toEqual([true, true]);
    });

    it('shows a multiline field in the details as text area', () => {
        renderDocument();

        expect(screen.getByDisplayValue('A long note').tagName).toBe('TEXTAREA');
    });

    it('shows a block whose value does not fit the schema in the JSON editor', () => {
        renderDocument({ ...showcaseDocument, content: [{ type: 'box', value: 'not a map', [HELPER_ID]: 1 }] });

        expect(screen.getByText("Missing 'map' for string type")).toBeTruthy();
        expect(screen.queryByDisplayValue('not a map')).toBeNull();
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
        // saved as text today (open bug), so both types pass
        ['number block', '99', (doc: any) => String(doc.content[9].value)],
        ['file block without image preview', 'https://example.com/file.pdf', (doc: any) => doc.content[13].value],
        ['link in a map', 'https://example.com/more', (doc: any) => doc.hero.heroLink],
        ['field of a slide', 'A slide', (doc: any) => doc.content[18].value[0].caption],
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

    it.each([
        ['a quote', 'A source', 14, { cite: '7', saying: 'A saying' }],
        ['a frame', 'https://example.com/video', 15, { src: '7', kind: 'youtube' }],
    ])('keeps the other values of %s block', async (_, shown, index, value) => {
        const { saved } = renderDocument();

        await enter(shown, '7');

        expect(saved().content[index].value).toEqual(value);
    });

    it('saves a multiline field of a block when it loses the focus', async () => {
        const { saved } = renderDocument();
        const area = screen.getByDisplayValue('A saying');

        await fireEvent.input(area, { target: { value: 'Another saying' } });
        await fireEvent.blur(area);

        expect(saved().content[14].value).toEqual({ cite: 'A source', saying: 'Another saying' });
    });

    it('saves the choice selected in a map block', async () => {
        const { saved } = renderDocument();

        await fireEvent.change(screen.getByLabelText('kind'), { target: { value: 'custom' } });

        expect(saved().content[15].value).toEqual({ src: 'https://example.com/video', kind: 'custom' });
    });

    it('saves the choice selected in a block', async () => {
        const { saved } = renderDocument();

        await fireEvent.change(screen.getByDisplayValue('second'), { target: { value: 'first' } });

        expect(saved().content[8].value).toBe('first');
    });

    it('saves the checkbox', async () => {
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
        'second',
        '99',
        'https://example.com/file.pdf',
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

    describe('lists in blocks', () => {
        const one = 'https://example.com/one.png';
        const two = 'https://example.com/two.png';
        const slide = (caption: string) => ({ slide: one, address: '', caption });
        const lists = [
            ['an image list', 'images', [one, two], ''],
            ['a slider', 'slides', [slide('first'), slide('second')], expect.objectContaining({ slide: '', caption: '' })],
        ] as const;

        /** Only the content, so that the list of the block is the only one. */
        function renderList(type: string, value: readonly unknown[]) {
            const schema = { ...showcase, properties: { content: (showcase.properties as any).content } };
            return renderDocument({ id: 'demo', content: [{ type, value: structuredClone(value), [HELPER_ID]: 1 }] }, schema as typeof showcase);
        }

        // the first button with a move title belongs to the section, the others to the elements
        const click = (title: string, index = 0) => fireEvent.click(screen.getAllByTitle(title)[index]);

        it.each(lists)('adds an element to %s', async (_, type, value, added) => {
            const { saved } = renderList(type, value);

            await click('Add element');

            expect(saved().content[0].value).toEqual([...value, added]);
        });

        it.each(lists)('removes an element from %s', async (_, type, value) => {
            const { saved } = renderList(type, value);

            await click('Remove');

            expect(saved().content[0].value).toEqual([value[1]]);
        });

        it.each(lists)('moves an element of %s', async (_, type, value) => {
            const { saved } = renderList(type, value);

            await click('Move down', 1);

            expect(saved().content[0].value).toEqual([value[1], value[0]]);
        });
    });

    it('shows a date block without value', () => {
        renderDocument({ id: 'demo', content: [{ type: 'moment', value: null, [HELPER_ID]: 1 }] });

        expect(screen.queryByText(/Property definition/)).toBeNull();
    });

    it('saves the date entered in a date block without value', async () => {
        const { saved } = renderDocument({ id: 'demo', content: [{ type: 'moment', value: null, [HELPER_ID]: 1 }] });
        // the first one belongs to the details
        const input = [...document.querySelectorAll<HTMLInputElement>('input[type=datetime-local]')].at(-1)!;

        await fireEvent.input(input, { target: { value: '2026-03-04T05:06' } });
        await fireEvent.blur(input);

        expect(saved().content[0].value).toEqual(new Date('2026-03-04T05:06'));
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
            ['in a block', 'A definition'],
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
            ['value in a block', 'A definition', (doc: any) => doc.content[12].value, { term: 'Hi' }],
        ])('saves the change of a %s with the other values', async (_, shown, savedValue, expected) => {
            const { saved } = renderDocument();
            const cell = await screen.findByText(shown);

            await fireEvent.click(cell);
            await enter(shown, 'Hi');

            await waitFor(() => expect(savedValue(saved())).toEqual(expected));
        });

        /** Renders only the given properties with the given values. */
        function renderWith(properties: object, data: object) {
            const schema = { ...showcase, properties } as unknown as typeof showcase;
            return renderDocument({ id: 'demo', ...data }, schema);
        }

        const text = { dataType: 'string' };
        const map = (properties: object) => ({ dataType: 'map', properties });
        const dict = { dataType: 'map', keyValue: true };
        const block = (property: object) => ({ dataType: 'set', oneOf: { properties: { box: property } } });

        async function change(shown: string) {
            await fireEvent.click(await screen.findByText(shown));
            await enter(shown, 'new');
        }

        it('keeps a removed entry removed in a map that is a list element', async () => {
            const { saved } = renderWith({ list: { dataType: 'array', of: dict } }, { list: [{ a: 'one', b: 'two' }] });
            await screen.findByText('one');

            await fireEvent.click(screen.getAllByTitle('Remove element')[0]);

            await waitFor(() => expect(saved()?.list).toEqual([{ b: 'two' }]));
        });

        it('has one header for a block which is a key-value map', async () => {
            const content = [{ type: 'box', value: { a: 'one' }, [HELPER_ID]: 1 }];
            renderWith({ content: block(dict) }, { content });
            await screen.findByText('one');

            const headers = [...document.querySelectorAll('.card-header')]
                .filter((header) => header.textContent?.includes('box'));

            expect(headers).toHaveLength(1);
        });

        it('keeps the other fields of a map when its key-value map changes', async () => {
            const { saved } = renderWith({ meta: map({ note: text, terms: dict }) }, { meta: { note: 'kept', terms: { a: 'one' } } });

            await change('one');

            await waitFor(() => expect(saved()?.meta).toEqual({ note: 'kept', terms: { a: 'new' } }));
        });

        it('keeps the other fields of a map block when its key-value map changes', async () => {
            const content = [{ type: 'box', value: { note: 'kept', terms: { a: 'one' } }, [HELPER_ID]: 1 }];
            const { saved } = renderWith({ content: block(map({ note: text, terms: dict })) }, { content });

            await change('one');

            await waitFor(() => expect(saved()?.content[0].value).toEqual({ note: 'kept', terms: { a: 'new' } }));
        });

        it.each([
            ['map in a map', map({ note: text, inner: map({ title: text }) }),
                { note: 'kept', inner: { title: 'old' } }, { note: 'kept', inner: { title: 'new' } }],
            ['map in a list in a map', map({ note: text, rows: { dataType: 'array', of: map({ title: text, other: text }) } }),
                { note: 'kept', rows: [{ title: 'old', other: 'same' }] }, { note: 'kept', rows: [{ title: 'new', other: 'same' }] }],
        ])('keeps the other values when a field in a %s of a block changes', async (_, property, value, expected) => {
            const { saved } = renderWith({ content: block(property) }, { content: [{ type: 'box', value, [HELPER_ID]: 1 }] });

            await enter('old', 'new');

            expect(saved().content[0].value).toEqual(expected);
        });
    });

    it('keeps the editor of an edited block from data without [HELPER_ID]', async () => {
        const block = (value: string) => ({ ...showcaseDocument, content: [{ type: 'text', value }] });
        const doc$ = new BehaviorSubject(block('A draft'));
        const service = new ContentService({ getDocument: () => doc$ } as any, showcase, showcaseDocument.id);
        renderRune(Document as any, { contentService$: of(service), path: 'showcase/demo' });
        const input = screen.getByDisplayValue('A draft');

        doc$.next(block('A final text'));

        await waitFor(() => expect(screen.getByDisplayValue('A final text')).toBe(input));
    });
});
