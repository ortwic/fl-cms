import { describe, expect, it } from 'vitest';
import { yaml } from '@codemirror/lang-yaml';
import { EditorState } from '@codemirror/state';
import { stateExtensions } from 'codemirror-json-schema';
import { yamlSchemaLinter } from 'codemirror-json-schema/yaml';
import jsYaml from 'js-yaml';
import { templates } from './predefined-collections';
import { contentAreaTemplate, createInsert, dataTypes, loadProperty } from './property-snippets';
import schema from './property.schema.json';

/** Error messages of the editor for the YAML text. */
async function validate(doc: string) {
    const state = EditorState.create({ doc, extensions: [yaml(), stateExtensions(schema as any)] });
    const diagnostics = await yamlSchemaLinter()({ state } as any);
    return diagnostics.map(({ message }) => message);
}

describe('property.schema.json', () => {
    it.each(Object.keys(templates))('accepts the template "%s"', async (key) => {
        expect(await validate(jsYaml.dump(templates[key].properties))).to.be.empty;
    });

    it('accepts the content area', async () => {
        expect(await validate(jsYaml.dump({ content: contentAreaTemplate }))).to.be.empty;
    });

    it.each(dataTypes)('accepts a new property of the dialog: %s', async (dataType) => {
        const level = { path: [], indent: '', empty: true, range: { from: 0, to: 0 } };
        const { text } = createInsert(level, 'field', loadProperty(undefined, dataType, {}));

        expect(await validate(text)).to.be.empty;
    });

    it.each([
        ['map', 'a:\n  dataType: map\n  properties:\n    b:\n      dataType: string\n      url: true\n'],
        ['array', 'a:\n  dataType: array\n  of:\n    dataType: string\n    url: true\n'],
        ['set', 'a:\n  dataType: set\n  oneOf:\n    properties:\n      b:\n        dataType: string\n        url: true\n'],
    ])('reports a field of another data type inside a %s', async (_, doc) => {
        const messages = await validate(doc);

        expect(messages).to.have.length(1);
        expect(messages[0]).to.contain('`url`').and.contain('is not allowed');
    });

    it('reports a content area that is not a set', async () => {
        const messages = await validate('content:\n  dataType: map\n');

        expect(messages).to.have.length(1);
        expect(messages[0]).to.contain('content.dataType');
    });
});
