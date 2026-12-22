import type { ensureSyntaxTree } from '@codemirror/language';
import type { Extension } from '@codemirror/state';

/*
 * Types of the YAML editor of a collection schema: the syntax tree, the levels that take property entries
 * (`properties`, `oneOf.properties`, below `of`), the entries on them and the interface of the editor.
 */

export type SyntaxTree = NonNullable<ReturnType<typeof ensureSyntaxTree>>;
export type SyntaxNode = ReturnType<SyntaxTree['resolveInner']>;
export type TextRange = { from: number; to: number };

/** The mapping of the YAML document that receives a new property. */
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

/** An entry of a level, for the buttons inside the editor. */
export type LevelEntry = {
    key: string;
    /** End of the first line of the entry, where the edit button goes. */
    lineEnd: number;
    /** End of its last line, where the add bar behind it goes. */
    endAt: number;
};

/** A level with its entries, for the buttons inside the editor. */
export type LevelInfo = {
    path: string[];
    /** Indentation of the entries on this level (also of an empty one). */
    indent: string;
    entries: LevelEntry[];
    /** End of the last line of the level, where the add bar of an empty level goes. */
    addAt: number;
};

/** The `of` entry of an array: a property like the entries of a level, but alone and without its own key. */
export type ItemInfo = { path: string[]; lineEnd: number };

/** All levels and array items of a schema that have buttons. */
export type EditorLevels = { levels: LevelInfo[]; items: ItemInfo[] };

/** Handlers of the buttons inside the editor (see `schemaWidgets.ts`). */
export type PropertyWidgetHandlers = {
    /** An add bar of the level at `path` was clicked: the one behind the entry `afterKey`, or the one of an empty level. */
    onAdd(path: string[], event: MouseEvent, afterKey?: string): void;
    /** The edit button of the property `key` on the level at `path` was clicked. */
    onEdit(path: string[], key: string): void;
    /** The edit button of the item (`of`) of the array at `path` was clicked. */
    onEditItem(path: string[]): void;
};

/** Small interface of the editor for dialogs that insert YAML text. */
export interface EditorHandle {
    /** The level at `path`, `undefined` if the YAML has no such level or cannot take a new entry. */
    getLevel(path: string[]): TargetLevel | undefined;
    /** The entry `key` of the level at `path`. */
    getEntry(path: string[], key: string): PropertyEntry | undefined;
    /** Current text of the editor, which is ahead of `onChanged` by the debounce. */
    getText(): string;
    /** Replaces `range` (default: the selection) with `text` in one undo step and puts the cursor on its first character. */
    insert(text: string, range?: TextRange): void;
}

export type EditorParams<T> = {
    value: T;
    theme: 'dark' | 'light';
    schema: {};
    extensions: Extension[];
    debounceInMs?: number;
    onChanged(value: T): void;
    onError(error: string): void;
    onReady?(editor: EditorHandle): void;
    /** Edit and add buttons inside the editor, none if left out. */
    widgets?: PropertyWidgetHandlers;
};
