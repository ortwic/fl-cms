import { ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { EditorLevels, EditButton, LevelInfo, PropertyEntry, SyntaxNode, SyntaxTree, TargetLevel } from './schema-editor.type';

/** Where things are in the YAML syntax tree of a collection schema: the levels that take property entries and the entries on them. */

/** Key below an array that holds the settings of its items. */
export const ARRAY_KEY = 'of';

export const mappingOf = (parent: SyntaxNode) => parent.getChild('BlockMapping') ?? parent.getChild('FlowMapping');

export function keyOf(state: EditorState, pair: SyntaxNode) {
    const key = pair.getChild('Key');
    return key ? state.doc.sliceString(key.from, key.to).replace(/^(['"])(.*)\1$/, '$2') : undefined;
}

export const syntaxTreeOf = (state: EditorState): SyntaxTree | null => ensureSyntaxTree(state, state.doc.length, 200);

/** The indentation of the line at `position`. */
function indentAt(doc: EditorState['doc'], position: number) {
    return /^\s*/.exec(doc.lineAt(position).text)![0];
}

const findPair = (state: EditorState, mapping: SyntaxNode | null | undefined, key: string) =>
    mapping?.name === 'BlockMapping' ? mapping.getChildren('Pair').find((pair) => keyOf(state, pair) === key) : undefined;

/** The mapping at `path` and the entry that holds it, `undefined` if the path does not exist. */
function findMapping(state: EditorState, path: string[]) {
    const tree = syntaxTreeOf(state);
    if (!tree) {
        return undefined;
    }

    const root = tree.topNode.getChild('Document');
    let mapping = root ? mappingOf(root) : null;
    let owner: SyntaxNode | null = null;
    for (const key of path) {
        const pair: SyntaxNode | undefined = findPair(state, mapping, key);
        if (!pair) {
            return undefined;
        }
        owner = pair;
        mapping = mappingOf(pair);
    }
    return { root, mapping, owner };
}

/** The level at `path` (see `TargetLevel.path`), `undefined` if the YAML has no such level or cannot take a new entry. */
export function findLevel(state: EditorState, path: string[]): TargetLevel | undefined {
    const { doc } = state;
    const found = findMapping(state, path);
    if (!found) {
        return undefined;
    }
    const { root, mapping, owner } = found;

    if (mapping?.name === 'BlockMapping') {
        const pairs = mapping.getChildren('Pair');
        return { path, indent: indentAt(doc, pairs[0].from), range: { from: pairs[pairs.length - 1].to, to: pairs[pairs.length - 1].to }, empty: false };
    }

    const indent = owner ? indentAt(doc, owner.from) + '  ' : '';
    if (mapping && !mapping.getChild('Pair')) {
        // include the blanks before `{}` so no trailing blank is left behind the key
        const blanks = /[ \t]*$/.exec(doc.sliceString(doc.lineAt(mapping.from).from, mapping.from))![0].length;
        return { path, indent, range: { from: mapping.from - blanks, to: mapping.to }, empty: true };
    }
    if (!mapping && !owner && !root?.firstChild) {
        return { path, indent, range: { from: doc.length, to: doc.length }, empty: true };
    }
    if (!mapping && owner?.lastChild?.name === ':') {
        return { path, indent, range: { from: owner.to, to: owner.to }, empty: true };
    }
    return undefined; // scalar value or non-empty flow mapping: nothing to append to
}

/** The entry `key` on the level at `path`, `undefined` if there is none. */
export function findEntry(state: EditorState, path: string[], key: string): PropertyEntry | undefined {
    const { doc } = state;
    const level = findLevel(state, path);
    if (!level || level.empty) {
        return undefined;
    }
    const pair = findPair(state, findMapping(state, path)?.mapping, key);
    if (!pair) {
        return undefined;
    }
    const range = { from: pair.from, to: pair.to };
    // the line break before the entry goes with it, on the first line the one behind
    const lineStart = doc.lineAt(pair.from).from;
    const removeRange = lineStart > 0 ? { from: lineStart - 1, to: pair.to } : { from: 0, to: Math.min(pair.to + 1, doc.length) };
    return { level, range, removeRange };
}

/**
 * All levels that take property entries, with block syntax only (they are the ones a new entry can be appended to),
 * and the items of the arrays.
 */
export function listLevels(state: EditorState): EditorLevels | undefined {
    const { doc } = state;
    const tree = syntaxTreeOf(state);
    if (!tree) {
        return undefined;
    }
    const levels: LevelInfo[] = [];
    const editButtons: EditButton[] = [];
    const root = tree.topNode.getChild('Document');
    if (!root?.firstChild) {
        // an empty document has no content node at all
        return doc.toString().trim() ? undefined : { levels: [{ path: [], indent: '', entries: [], addAt: doc.length }], editButtons };
    }
    const lineEnd = (position: number) => doc.lineAt(position).to;

    // `holder` is the entry that has `properties:` or `oneOf:` below; `value` the mapping of the level, if any
    const walkLevel = (value: SyntaxNode | null, holder: SyntaxNode | null, path: string[]) => {
        if (value?.name !== 'BlockMapping') {
            // `properties:` and `properties: {}` are empty levels
            const isEmpty = value ? !value.getChild('Pair') : holder?.lastChild?.name === ':';
            if (holder && isEmpty) {
                levels.push({ path, indent: indentAt(doc, holder.from) + '  ', entries: [], addAt: lineEnd(holder.to) });
            }
            return;
        }
        const pairs = value.getChildren('Pair');
        levels.push({
            path,
            indent: indentAt(doc, pairs[0].from),
            entries: pairs.map((pair) => ({ key: keyOf(state, pair) ?? '', endAt: lineEnd(pair.to) })),
            addAt: lineEnd(pairs[pairs.length - 1].to),
        });
        pairs.forEach((pair) => {
            const key = keyOf(state, pair) ?? '';
            editButtons.push({ path, key, lineEnd: lineEnd(pair.from) });
            walkProperty(pair, [...path, key]);
        });
    };

    // the pairs below a property that hold levels: `properties`, `oneOf.properties` and `of` (again a property)
    const walkProperty = (property: SyntaxNode, path: string[]) => {
        const mapping = mappingOf(property);
        for (const pair of mapping?.name === 'BlockMapping' ? mapping.getChildren('Pair') : []) {
            switch (keyOf(state, pair)) {
                case 'properties':
                    walkLevel(mappingOf(pair), pair, [...path, 'properties']);
                    break;
                case 'oneOf': {
                    const inner = mappingOf(pair);
                    const properties = findPair(state, inner, 'properties');
                    if (properties) {
                        walkLevel(mappingOf(properties), properties, [...path, 'oneOf', 'properties']);
                    }
                    break;
                }
                case ARRAY_KEY: {
                    const item = mappingOf(pair);
                    if (item?.getChild('Pair')) {
                        // the item of an array has no key of its own
                        editButtons.push({ path, key: null, lineEnd: lineEnd(pair.from) });
                        walkProperty(pair, [...path, ARRAY_KEY]);
                    } else {
                        // an empty item still needs its type, it is an empty level like `properties`
                        walkLevel(item, pair, [...path, ARRAY_KEY]);
                    }
                    break;
                }
            }
        }
    };

    walkLevel(mappingOf(root), null, []);
    return { levels, editButtons };
}
