import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import type { TargetLevel } from '../directives/schemaEditor';
import { createPropertySnippets, propertyTypes, type SnippetDataType } from './property-snippets';

const snippets = createPropertySnippets();

const level = (override: Partial<TargetLevel> = {}): TargetLevel => ({
    path: [],
    indent: '',
    range: { from: 0, to: 0 },
    empty: false,
    ...override,
});

/** What the editor does with the result of `createInsert`. */
const applied = (doc: string, { text, range }: { text: string; range: { from: number; to: number } }) =>
    doc.slice(0, range.from) + text + doc.slice(range.to);

describe('propertyTypes', () => {
    it.each(Object.keys(propertyTypes) as SnippetDataType[])('%s has a description and unique field keys', (dataType) => {
        const { description, fields } = propertyTypes[dataType];
        const keys = fields.map((field) => field.key);

        expect(description).not.toBe('');
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('offers `choice` fields only with options', () => {
        const invalid = Object.values(propertyTypes)
            .flatMap((type) => type.fields)
            .filter((field) => field.kind === 'choice' && !field.options?.length);

        expect(invalid).toEqual([]);
    });
});

describe('createPropertySnippets', () => {
    describe('readSiblings', () => {
        const doc = 'title:\n  dataType: string\nbody:\n  dataType: set\n  oneOf:\n    properties:\n      text:\n        dataType: string\n';

        it('returns the properties of the root', () => {
            expect(Object.keys(snippets.readSiblings(doc, [])!)).to.have.members(['title', 'body']);
        });

        it('returns the properties of a nested level', () => {
            expect(Object.keys(snippets.readSiblings(doc, ['body', 'oneOf', 'properties'])!)).to.have.members(['text']);
        });

        it('treats an empty document and a key without value as no properties', () => {
            expect(snippets.readSiblings('', [])).toEqual({});
            expect(snippets.readSiblings('map:\n  properties:\n', ['map', 'properties'])).toEqual({});
        });

        it('returns undefined for invalid YAML', () => {
            expect(snippets.readSiblings('title: [unclosed', [])).toBeUndefined();
        });

        it('returns undefined if the level is not a mapping', () => {
            expect(snippets.readSiblings('list:\n  - one\n', ['list'])).toBeUndefined();
            expect(snippets.readSiblings('title: text\n', ['title'])).toBeUndefined();
        });
    });

    describe('initialValues', () => {
        it('prefills order with the highest order of the siblings plus one', () => {
            const siblings = { a: { dataType: 'string', order: 2 }, b: { dataType: 'string', order: 7 }, c: { dataType: 'string' } };

            expect(snippets.initialValues('string', siblings as any).order).toBe('8');
        });

        it('leaves order empty if no sibling has one', () => {
            expect(snippets.initialValues('string', { a: { dataType: 'string' } } as any)).not.toHaveProperty('order');
        });

        it('preselects `link` for url, whose `url` field is required', () => {
            expect(snippets.initialValues('url', {}).url).toBe('true');
        });
    });

    describe('checkKey', () => {
        const siblings = { title: { dataType: 'string' } } as any;

        it('rejects an empty key', () => {
            expect(snippets.checkKey('  ', siblings)).toMatch(/required/);
        });

        it('rejects a key that exists on the level', () => {
            expect(snippets.checkKey(' title ', siblings)).toMatch(/exists already/);
        });

        it('accepts a free key, also if it is named like an object method', () => {
            expect(snippets.checkKey('subtitle', siblings)).toBeUndefined();
            expect(snippets.checkKey('toString', siblings)).toBeUndefined();
        });
    });

    describe('describeTarget', () => {
        it('names the collection for the root and the dotted path otherwise', () => {
            expect(snippets.describeTarget(level())).toBe('collection');
            expect(snippets.describeTarget(level({ path: ['content', 'oneOf', 'properties'] }))).toBe('content.oneOf.properties');
        });
    });

    describe('createInsert', () => {
        it('appends to a block level with the indentation of the siblings', () => {
            const doc = 'content:\n  oneOf:\n    properties:\n      text:\n        dataType: string';
            const target = level({
                path: ['content', 'oneOf', 'properties'],
                indent: '      ',
                range: { from: doc.length, to: doc.length },
            });

            const result = yaml.load(applied(doc, snippets.createInsert(target, 'quote', 'string', { name: 'Quote' }))) as any;

            expect(result.content.oneOf.properties.quote).toEqual({ dataType: 'string', name: 'Quote' });
            expect(Object.keys(result.content.oneOf.properties)).to.have.members(['text', 'quote']);
        });

        it('replaces an empty document', () => {
            const result = snippets.createInsert(level({ empty: true }), 'title', 'boolean', {});

            expect(applied('', result)).toBe('title:\n  dataType: boolean');
        });

        it('replaces `{}` on the root without leaving a blank line', () => {
            const doc = '{}\n';
            const result = snippets.createInsert(level({ empty: true, range: { from: 0, to: 2 } }), 'title', 'number', {});

            expect(applied(doc, result)).toBe('title:\n  dataType: number\n');
        });

        it('replaces `{}` of a nested level together with the blanks before it', () => {
            const doc = 'blocks:\n  properties: {}\n';
            const target = level({ path: ['blocks', 'properties'], indent: '    ', empty: true, range: { from: 21, to: 24 } });

            expect(doc.slice(21, 24)).toBe(' {}');
            expect(applied(doc, snippets.createInsert(target, 'title', 'string', {}))).toBe(
                'blocks:\n  properties:\n    title:\n      dataType: string\n',
            );
        });

        it('adds below a key without value', () => {
            const doc = 'blocks:\n  properties:\n';
            const target = level({ path: ['blocks', 'properties'], indent: '    ', empty: true, range: { from: 21, to: 21 } });

            expect(yaml.load(applied(doc, snippets.createInsert(target, 'title', 'string', {})))).toEqual({
                blocks: { properties: { title: { dataType: 'string' } } },
            });
        });

        it('writes dataType first and only the fields that are filled in', () => {
            const { text } = snippets.createInsert(level(), 'title', 'string', {
                name: 'Title',
                order: '3',
                description: '  ',
                multiline: '',
            });

            expect(text).toBe('\ntitle:\n  dataType: string\n  name: Title\n  order: 3');
        });

        it('converts numbers, flags and choices to their YAML types', () => {
            const { text } = snippets.createInsert(level(), 'link', 'url', {
                url: 'true',
                email: 'false',
                readOnly: 'true',
                columnWidth: '120',
            });

            expect(yaml.load(text)).toEqual({
                link: { dataType: 'url', url: true, email: false, readOnly: true, columnWidth: 120 },
            });
        });

        it('keeps a string choice as string', () => {
            const { text } = snippets.createInsert(level(), 'image', 'url', { url: 'image' });

            expect(yaml.load(text)).toEqual({ image: { dataType: 'url', url: 'image' } });
        });

        it('leaves out a number that is not a number', () => {
            const { text } = snippets.createInsert(level(), 'size', 'number', { columnWidth: 'wide' });

            expect(yaml.load(text)).toEqual({ size: { dataType: 'number' } });
        });

        it('ignores values that are not a choice of the field', () => {
            const { text } = snippets.createInsert(level(), 'created', 'date', { autoValue: 'sometimes', mode: 'date_time' });

            expect(yaml.load(text)).toEqual({ created: { dataType: 'date', mode: 'date_time' } });
        });

        it('quotes keys and texts that YAML would misread', () => {
            const { text } = snippets.createInsert(level(), ' my key: 1 ', 'string', { description: 'yes: maybe # no' });

            expect(yaml.load(text)).toEqual({ 'my key: 1': { dataType: 'string', description: 'yes: maybe # no' } });
        });
    });
});
