import { ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';

export type SyntaxNode = ReturnType<NonNullable<ReturnType<typeof ensureSyntaxTree>>['resolveInner']>;
export type TextRange = { from: number; to: number };

/*
 * Where things are in the YAML syntax tree of a collection schema: the levels that take property entries
 * (`properties`, `oneOf.properties`, below `of`) and the entries on them.
 */

/** The mapping of the YAML document that receives a new property at the cursor. */
export type TargetLevel = {
    /** Keys from the collection root to the mapping, e.g. `['content', 'oneOf', 'properties']`. Empty for the root. */
    path: string[];
    /** Indentation of the entries on this level. */
    indent: string;
    /** Where a new entry goes: the end of the last entry, or the part to replace if `empty`. */
    range: TextRange;
    /**
     * No block entries yet: `{}`, a key without value or an empty document. `range` then covers the `{}` (or is the
     * insertion point) and the text must build the block itself, starting with a line break unless on the root.
     */
    empty: boolean;
};

/** One property entry of a level, e.g. `title:` with everything below it. */
export type PropertyEntry = {
    key: string;
    level: TargetLevel;
    /** Source text of the entry, the first line without indentation. */
    text: string;
    range: TextRange;
    /** `range` plus the line break before it, to delete the entry. */
    removeRange: TextRange;
};

/** Handlers of the buttons inside the editor (see `schemaWidgets.ts`). */
export type PropertyWidgetHandlers = {
    /** The add bar of the level at `path` was clicked. */
    onAdd(path: string[], event: MouseEvent): void;
    /** The edit button of the property `key` on the level at `path` was clicked. */
    onEdit(path: string[], key: string): void;
    /** The edit button of the item (`of`) of the array at `path` was clicked. */
    onEditItem(path: string[]): void;
};

type Tree = NonNullable<ReturnType<typeof ensureSyntaxTree>>;

export const mappingOf = (parent: SyntaxNode) => parent.getChild('BlockMapping') ?? parent.getChild('FlowMapping');

export function keyOf(state: EditorState, pair: SyntaxNode) {
    const key = pair.getChild('Key');
    return key ? state.doc.sliceString(key.from, key.to).replace(/^(['"])(.*)\1$/, '$2') : undefined;
}

export const syntaxTreeOf = (state: EditorState): Tree | null => ensureSyntaxTree(state, state.doc.length, 200);

/** The mapping at `path` (see `TargetLevel.path`), `undefined` if the YAML has no such level or cannot take a new entry. */
export function findLevel(state: EditorState, path: string[]): TargetLevel | undefined {
    const { doc } = state;
    const tree = syntaxTreeOf(state);
    if (!tree) {
        return undefined;
    }
    const indentOf = (position: number) => /^\s*/.exec(doc.lineAt(position).text)![0];

    const root = tree.topNode.getChild('Document');
    let mapping = root ? mappingOf(root) : null;
    let owner: SyntaxNode | null = null; // entry that holds the mapping
    for (const key of path) {
        const pair: SyntaxNode | undefined =
            mapping?.name === 'BlockMapping' ? mapping.getChildren('Pair').find((p) => keyOf(state, p) === key) : undefined;
        if (!pair) {
            return undefined;
        }
        owner = pair;
        mapping = mappingOf(pair);
    }

    if (mapping?.name === 'BlockMapping') {
        const pairs = mapping.getChildren('Pair');
        return { path, indent: indentOf(pairs[0].from), range: { from: pairs[pairs.length - 1].to, to: pairs[pairs.length - 1].to }, empty: false };
    }

    const indent = owner ? indentOf(owner.from) + '  ' : '';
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
    const tree = syntaxTreeOf(state);
    const root = tree?.topNode.getChild('Document');
    if (!level || level.empty || !root) {
        return undefined;
    }
    let mapping = mappingOf(root);
    for (const step of path) {
        const pair = mapping?.getChildren('Pair').find((p) => keyOf(state, p) === step);
        mapping = pair ? mappingOf(pair) : null;
    }
    const pair = mapping?.getChildren('Pair').find((p) => keyOf(state, p) === key);
    if (!pair) {
        return undefined;
    }
    const range = { from: pair.from, to: pair.to };
    // the line break before the entry goes with it, on the first line the one behind
    const lineStart = doc.lineAt(pair.from).from;
    const removeRange = lineStart > 0 ? { from: lineStart - 1, to: pair.to } : { from: 0, to: Math.min(pair.to + 1, doc.length) };
    return { key, level, text: doc.sliceString(range.from, range.to), range, removeRange };
}

/** Keys of all entries around `position`, outermost first. */
export function entryPathAt(state: EditorState, position: number) {
    const tree = syntaxTreeOf(state);
    const entryPath: string[] = [];
    for (let node: SyntaxNode | null = tree?.resolveInner(position, -1) ?? null; node; node = node.parent) {
        const key = node.name === 'Pair' ? keyOf(state, node) : undefined;
        if (key !== undefined) {
            entryPath.unshift(key);
        }
    }
    return entryPath;
}


/** A level with its entries, for the buttons inside the editor. */
export type LevelInfo = {
    path: string[];
    entries: { key: string; /** end of the first line of the entry */ lineEnd: number }[];
    /** End of the last line of the level, where the add bar goes. */
    addAt: number;
};

/** The `of` entry of an array: a property like the entries of a level, but alone and without its own key. */
export type ItemInfo = { path: string[]; lineEnd: number };

/**
 * All levels that take property entries, with block syntax only (they are the ones a new entry can be appended to),
 * and the items of the arrays.
 */
export function listLevels(state: EditorState): { levels: LevelInfo[]; items: ItemInfo[] } | undefined {
    const { doc } = state;
    const tree = syntaxTreeOf(state);
    if (!tree) {
        return undefined;
    }
    const levels: LevelInfo[] = [];
    const items: ItemInfo[] = [];
    const root = tree.topNode.getChild('Document');
    if (!root?.firstChild) {
        // an empty document has no content node at all
        return doc.toString().trim() ? undefined : { levels: [{ path: [], entries: [], addAt: doc.length }], items };
    }
    const lineEnd = (position: number) => doc.lineAt(position).to;

    // `holder` is the entry that has `properties:` or `oneOf:` below; `value` the mapping of the level, if any
    const walkLevel = (value: SyntaxNode | null, holder: SyntaxNode | null, path: string[]) => {
        if (value?.name !== 'BlockMapping') {
            if (!value && holder?.lastChild?.name === ':') {
                levels.push({ path, entries: [], addAt: lineEnd(holder.to) });
            }
            return;
        }
        const pairs = value.getChildren('Pair');
        levels.push({
            path,
            entries: pairs.map((pair) => ({ key: keyOf(state, pair) ?? '', lineEnd: lineEnd(pair.from) })),
            addAt: lineEnd(pairs[pairs.length - 1].to),
        });
        pairs.forEach((pair) => walkProperty(pair, [...path, keyOf(state, pair) ?? '']));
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
                    const properties =
                        inner?.name === 'BlockMapping' ? inner.getChildren('Pair').find((p) => keyOf(state, p) === 'properties') : undefined;
                    if (properties) {
                        walkLevel(mappingOf(properties), properties, [...path, 'oneOf', 'properties']);
                    }
                    break;
                }
                case 'of':
                    items.push({ path, lineEnd: lineEnd(pair.from) });
                    walkProperty(pair, [...path, 'of']);
                    break;
            }
        }
    };

    walkLevel(mappingOf(root), null, []);
    return { levels, items };
}
