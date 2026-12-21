import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import type { TargetLevel } from '../directives/schema-editor.type';
import { createPropertySnippets, propertyTypes, switchableTypes, typeGroups } from './property-snippets';
import type { SnippetDataType } from './property-snippets.type';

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

    it('lets a conditional field depend on a field of the same type', () => {
        const invalid = Object.values(propertyTypes).flatMap((type) =>
            [...type.fields, ...(type.shell ?? [])]
                .filter((entry) => entry.when)
                .filter((entry) => !type.fields.some((field) => field.key === entry.when!.key)),
        );

        expect(invalid).toEqual([]);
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

        it('preselects the first option of a choice that has no "nothing" option', () => {
            expect(snippets.initialValues('url', {}).url).toBe('true');
            expect(snippets.initialValues('array', {})['of.dataType']).toBe('string');
            expect(snippets.initialValues('date', {})).not.toHaveProperty('mode');
        });
    });

    describe('isShown', () => {
        const storagePath = propertyTypes.array.fields.find((field) => field.key === 'of.storage.storagePath')!;
        const name = propertyTypes.array.fields.find((field) => field.key === 'name')!;

        it('shows a conditional field only while its condition holds', () => {
            expect(snippets.isShown(storagePath, { 'of.dataType': 'file' })).toBe(true);
            expect(snippets.isShown(storagePath, { 'of.dataType': 'map' })).toBe(false);
            expect(snippets.isShown(storagePath, {})).toBe(false);
        });

        it('always shows a field without a condition', () => {
            expect(snippets.isShown(name, {})).toBe(true);
        });
    });

    describe('groupOf', () => {
        const field = (type: SnippetDataType, key: string) => propertyTypes[type].fields.find((f) => f.key === key)!;

        it('puts checkboxes, column width and description under advanced', () => {
            expect(snippets.groupOf(field('string', 'columnWidth'))).toBe('advanced');
            expect(snippets.groupOf(field('string', 'description'))).toBe('advanced');
        });

        it('keeps name, order and the other inputs of the simple types under general', () => {
            expect(snippets.groupOf(field('string', 'name'))).toBe('general');
            expect(snippets.groupOf(field('string', 'enumValues'))).toBe('general');
            expect(snippets.groupOf(field('date', 'mode'))).toBe('general');
        });

        it('puts multiline and markdown of the string type under specific', () => {
            expect(snippets.groupOf(field('string', 'multiline'))).toBe('specific');
            expect(snippets.groupOf(field('string', 'markdown'))).toBe('specific');
        });

        it('puts the settings of the complex types under specific', () => {
            expect(snippets.groupOf(field('file', 'storage.storagePath'))).toBe('specific');
            expect(snippets.groupOf(field('array', 'of.dataType'))).toBe('specific');
        });

        it('has specific fields only for string and the complex types', () => {
            const withSpecific = (Object.keys(propertyTypes) as SnippetDataType[]).filter((dataType) =>
                propertyTypes[dataType].fields.some((f) => snippets.groupOf(f) === 'specific'),
            );

            expect(withSpecific).to.have.members(['string', 'file', 'reference', 'array', 'dict', 'set']);
        });
    });

    describe('isChecked', () => {
        const editable = propertyTypes.string.fields.find((field) => field.key === 'editable')!;
        const readOnly = propertyTypes.string.fields.find((field) => field.key === 'readOnly')!;

        it('starts with the default of the app and follows the form value', () => {
            expect(snippets.isChecked(editable, {})).toBe(true);
            expect(snippets.isChecked(readOnly, {})).toBe(false);
            expect(snippets.isChecked(editable, { editable: 'false' })).toBe(false);
            expect(snippets.isChecked(readOnly, { readOnly: 'true' })).toBe(true);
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
        it('has no names for the root', () => {
            expect(snippets.describeTarget(level())).toEqual([]);
        });

        it('names the properties above the level and leaves out the structure between them', () => {
            expect(snippets.describeTarget(level({ path: ['seo', 'properties'] }))).toEqual(['seo']);
            expect(snippets.describeTarget(level({ path: ['body', 'oneOf', 'properties', 'quote', 'properties'] }))).toEqual(['body', 'quote']);
            expect(snippets.describeTarget(level({ path: ['items', 'of', 'properties'] }))).toEqual(['items']);
        });

        it('treats a property that is named like the structure as a name', () => {
            expect(snippets.describeTarget(level({ path: ['of', 'properties', 'properties', 'properties'] }))).toEqual(['of', 'properties']);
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

        it('converts numbers, checkboxes and choices to their YAML types', () => {
            const { text } = snippets.createInsert(level(), 'link', 'url', {
                url: 'true',
                email: 'true',
                readOnly: 'true',
                editable: 'false',
                columnWidth: '120',
            });

            expect(yaml.load(text)).toEqual({
                link: { dataType: 'url', url: true, email: true, readOnly: true, editable: false, columnWidth: 120 },
            });
        });

        it('writes a checkbox only if it differs from the default of the app', () => {
            const untouched = snippets.createInsert(level(), 'a', 'string', {});
            const sameAsDefault = snippets.createInsert(level(), 'a', 'string', { readOnly: 'false', editable: 'true' });

            expect(untouched.text).toBe('\na:\n  dataType: string');
            expect(sameAsDefault.text).toBe(untouched.text);
        });

        it('writes a list from comma separated values and leaves it out if empty', () => {
            const { text } = snippets.createInsert(level(), 'cover', 'file', {
                'storage.storagePath': 'images',
                'storage.acceptedFiles': ' image/*, application/pdf ,',
            });
            const empty = snippets.createInsert(level(), 'cover', 'file', { 'storage.storagePath': 'images', 'storage.acceptedFiles': ' , ' });

            expect((yaml.load(text) as any).cover.storage).toEqual({
                storagePath: 'images',
                acceptedFiles: ['image/*', 'application/pdf'],
            });
            expect((yaml.load(empty.text) as any).cover.storage).toEqual({ storagePath: 'images' });
        });

        it('writes enumValues from one entry per line, the label defaults to the id', () => {
            const { text } = snippets.createInsert(level(), 'state', 'string', {
                enumValues: 'draft: In progress\n\n  published  \n',
            });

            expect((yaml.load(text) as any).state.enumValues).toEqual([
                { id: 'draft', label: 'In progress' },
                { id: 'published', label: 'published' },
            ]);
        });

        it('writes nested values below their parent', () => {
            const { text } = snippets.createInsert(level(), 'tags', 'array', { 'of.dataType': 'string', expanded: 'false' });

            expect(yaml.load(text)).toEqual({ tags: { dataType: 'array', of: { dataType: 'string' }, expanded: false } });
        });

        it('creates a map as an empty block after its fields, without `null` or a trailing blank', () => {
            const { text } = snippets.createInsert(level({ indent: '  ' }), 'seo', 'map', { name: 'SEO' });

            expect(text).toBe('\n  seo:\n    dataType: map\n    name: SEO\n    properties:');
        });

        it('creates a dict as a map with `keyValue`, without properties', () => {
            const { text } = snippets.createInsert(level(), 'labels', 'dict', { name: 'Labels', expanded: 'false' });

            expect(text).toBe('\nlabels:\n  dataType: map\n  keyValue: true\n  name: Labels\n  expanded: false');
        });

        it('writes the column names of a dict as `keyValue` list', () => {
            const { text } = snippets.createInsert(level(), 'labels', 'dict', { keyValue: 'de, en' });

            expect(yaml.load(text)).toEqual({ labels: { dataType: 'map', keyValue: ['de', 'en'] } });
        });

        it('creates an array of maps with an empty `of.properties`', () => {
            const { text } = snippets.createInsert(level(), 'links', 'array', { 'of.dataType': 'map' });

            expect(text).toBe('\nlinks:\n  dataType: array\n  of:\n    dataType: map\n    properties:');
        });

        it('creates an array of sets with an empty `of.oneOf.properties`', () => {
            const { text } = snippets.createInsert(level(), 'rows', 'array', { 'of.dataType': 'set' });

            expect(text).toBe('\nrows:\n  dataType: array\n  of:\n    dataType: set\n    oneOf:\n      properties:');
        });

        it('writes the storage path only for an array of files', () => {
            const files = snippets.createInsert(level(), 'gallery', 'array', { 'of.dataType': 'file', 'of.storage.storagePath': 'images' });
            const texts = snippets.createInsert(level(), 'tags', 'array', { 'of.dataType': 'string', 'of.storage.storagePath': 'images' });

            expect((yaml.load(files.text) as any).gallery.of).toEqual({ dataType: 'file', storage: { storagePath: 'images' } });
            expect((yaml.load(texts.text) as any).tags.of).toEqual({ dataType: 'string' });
        });

        it('creates a set with `oneOf.properties` as an empty block below its settings', () => {
            const { text } = snippets.createInsert(level(), 'body', 'set', { 'oneOf.typeField': 'kind' });

            expect(text).toBe('\nbody:\n  dataType: set\n  oneOf:\n    typeField: kind\n    properties:');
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

    describe('editing an existing property', () => {
        it('detects the type the dialog offers, a map with keyValue counts as dict', () => {
            expect(snippets.detectType({ dataType: 'string' })).toBe('string');
            expect(snippets.detectType({ dataType: 'map', keyValue: true })).toBe('dict');
            expect(snippets.detectType({ dataType: 'map', keyValue: ['a'] })).toBe('dict');
            expect(snippets.detectType({ dataType: 'map', keyValue: false })).toBe('map');
            expect(snippets.detectType({ dataType: 'unknown' })).toBeUndefined();
            expect(snippets.detectType(null)).toBeUndefined();
        });

        it('turns a property back into form values', () => {
            const values = snippets.toFormValues('string', {
                dataType: 'string',
                name: 'Title',
                order: 2,
                multiline: true,
                enumValues: [{ id: 'a', label: 'a' }, { id: 'b', label: 'Bee' }],
            });

            expect(values).toMatchObject({ name: 'Title', order: '2', multiline: 'true', enumValues: 'a\nb: Bee' });
        });

        it('gives the same property back when the form is not touched', () => {
            const property = { dataType: 'string', name: 'Title', order: 2, multiline: true, columnWidth: 200 };
            const values = snippets.toFormValues('string', property);

            const text = snippets.createUpdate(level(), 'title', 'title', 'string', values, property);

            expect(yaml.load(text)).toEqual({ title: property });
        });

        it('keeps settings without a field and the child properties', () => {
            const property = { dataType: 'map', name: 'Old', validation: { required: true }, properties: { a: { dataType: 'string' } } };

            const text = snippets.createUpdate(level(), 'seo', 'seo', 'map', { name: 'New' }, property);

            expect(yaml.load(text)).toEqual({ seo: { ...property, name: 'New' } });
        });

        it('changes a nested value and keeps the others of the object', () => {
            const property = { dataType: 'file', storage: { storagePath: 'images', acceptedFiles: ['image/*'] } };
            const values = snippets.toFormValues('file', property);

            const text = snippets.createUpdate(level(), 'cover', 'cover', 'file', { ...values, 'storage.storagePath': 'x' }, property);

            expect((yaml.load(text) as any).cover.storage.storagePath).toBe('x');
        });

        it('renames and indents all lines but the first', () => {
            const text = snippets.createUpdate(level({ indent: '  ' }), 'a', 'b', 'string', {}, { dataType: 'string', name: 'x' });

            expect(text).toBe('b:\n    dataType: string');
        });
    });

    describe('type groups of the menu', () => {
        it('lists every data type exactly once', () => {
            const listed = typeGroups.flatMap((group) => group.types);

            expect(listed.sort()).toEqual(Object.keys(propertyTypes).sort());
        });

        it('starts with the basic types, before string', () => {
            expect(typeGroups.map((group) => group.label).slice(0, 2)).toEqual(['basic', 'string']);
        });

        it('groups only types without child properties and keeps string and the containers on their own', () => {
            for (const group of typeGroups.filter((group) => group.types.length > 1)) {
                for (const dataType of group.types) {
                    expect(propertyTypes[dataType].shell, dataType).toBeUndefined();
                }
            }
            expect(switchableTypes('string')).toEqual(['string']);
            expect(switchableTypes('map')).toEqual(['map']);
            expect(switchableTypes('number')).toEqual(['number', 'boolean', 'date']);
            expect(switchableTypes('file')).toEqual(['file']);
        });
    });

    describe('changing the data type', () => {
        it('keeps what both types have in common and starts the rest fresh', () => {
            const values = snippets.switchType({ name: 'Size', order: '3', defaultValue: '5', readOnly: 'true' }, 'number', 'url', {});

            expect(values).toMatchObject({ name: 'Size', order: '3', readOnly: 'true' });
            expect(values).not.toHaveProperty('defaultValue');
        });

        it('removes the settings of the old type from an existing property', () => {
            const property = { dataType: 'file', name: 'Cover', storage: { storagePath: 'images', storeUrl: true } };

            const text = snippets.createUpdate(level(), 'cover', 'cover', 'number', { name: 'Cover' }, property, 'file');

            expect(yaml.load(text)).toEqual({ cover: { dataType: 'number', name: 'Cover' } });
        });

        it('reads a dict with column names back into the form', () => {
            const property = { dataType: 'map', keyValue: ['de', 'en'] };

            expect(snippets.detectType(property)).toBe('dict');
            expect(snippets.toFormValues('dict', property)).toEqual({ keyValue: 'de, en' });
            expect(snippets.toFormValues('dict', { dataType: 'map', keyValue: true })).toEqual({});
        });

        it('keeps `keyValue: true` for a dict without column names', () => {
            const text = snippets.createUpdate(level(), 'l', 'l', 'dict', { keyValue: '' }, { dataType: 'map', keyValue: ['de'] });

            expect(yaml.load(text)).toEqual({ l: { dataType: 'map', keyValue: true } });
        });
    });
});
