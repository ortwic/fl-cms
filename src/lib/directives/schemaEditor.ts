import yaml from 'js-yaml';
import { EditorView, basicSetup } from 'codemirror';
import { handleRefresh, stateExtensions } from 'codemirror-json-schema';
import { yamlSchemaLinter, yamlSchemaHover, yamlCompletion } from 'codemirror-json-schema/yaml';
import { autocompletion, CompletionContext } from '@codemirror/autocomplete';
import { indentLess, indentWithTab } from '@codemirror/commands';
import { yaml as yamlSupport } from '@codemirror/lang-yaml';
import { ensureSyntaxTree } from '@codemirror/language';
import { linter } from '@codemirror/lint';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { highlightActiveLine, hoverTooltip, keymap } from '@codemirror/view';
import type { ActionReturn } from 'svelte/action';
import { debounce } from '../utils/input.helper';

type SyntaxNode = ReturnType<NonNullable<ReturnType<typeof ensureSyntaxTree>>['resolveInner']>;
type TextRange = { from: number; to: number };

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

/** Small interface of the editor for dialogs that insert YAML text. */
export interface EditorHandle {
    /** Level at the cursor (root, `map.properties`, `set.oneOf.properties`, or those of an array item below `of`), `undefined` if the YAML has no usable structure. */
    getTargetLevel(): TargetLevel | undefined;
    /** Current text of the editor, which is ahead of `onChanged` by the debounce. */
    getText(): string;
    /** Replaces `range` (default: the selection) with `text` in one undo step and puts the cursor on its first character. */
    insert(text: string, range?: TextRange): void;
}

type EditorParams<T> = {
    value: T;
    theme: 'dark' | 'light';
    schema: {};
    extensions: Extension[];
    debounceInMs?: number;
    onChanged(value: T): void;
    onError(error: string): void;
    onReady?(editor: EditorHandle): void;
};

export function codemirror<T>(
    parent: HTMLElement,
    { value, theme, schema, extensions, debounceInMs, onChanged, onError, onReady }: EditorParams<T>,
): ActionReturn<Pick<EditorParams<T>, 'value' | 'theme'>> {
    const themeCompartment = new Compartment();
    const themeExtension = (theme: EditorParams<T>['theme']) => (theme === 'dark' ? oneDark : []);
    
    // An empty object is shown as an empty document: `yaml.dump({})` would give `{}`, a leftover of the JSON editor.
    const isEmptyObject = (obj: unknown) =>
        !!obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === 0;
    const dump = (obj: T) => (isEmptyObject(obj) ? '' : yaml.dump(obj));

    const handleChange = debounce((state: EditorState) => {
        try {
            const text = state.doc.toString();
            value = (text.trim() ? yaml.load(text) : {}) as T;
            onChanged(value);
        } catch (error: any) {
            onError(error.message);
        }
    }, debounceInMs || 500);

    const state = EditorState.create({
        doc: dump(value),
        extensions: [
            basicSetup,
            keymap.of([indentWithTab, { key: 'Shift-Tab', preventDefault: true, run: indentLess }]),
            autocompletion({
                activateOnTyping: true,
                override: [
                    // TODO override prevents TypeError: a.result.options is not iterable 
                    // https://github.com/jsonnext/codemirror-json-schema/issues/159
                    (ctx: CompletionContext) => {
                        const completion = yamlCompletion();
                        const result = completion(ctx);
                        return result && !Array.isArray(result) ? result : null;
                    },
                ],
            }),
            yamlSupport(),
            linter(yamlSchemaLinter(), {
                delay: 300,
                needsRefresh: handleRefresh,
            }),
            highlightActiveLine(),
            hoverTooltip(yamlSchemaHover()),
            stateExtensions(schema as any),
            EditorView.lineWrapping,
            EditorView.updateListener.of(({ state, docChanged }) => (docChanged ? handleChange(state) : null)),
            themeCompartment.of(themeExtension(theme)),
            ...extensions,
        ],
    });
    const editor = new EditorView({ state, parent });

    function updateTheme(newTheme: EditorParams<T>['theme']) {
        if (theme !== newTheme) {
            theme = newTheme;
            editor.dispatch({
                effects: themeCompartment.reconfigure(themeExtension(theme)),
            });
        }
    }

    function updateValue(newValue: T) {
        if (value !== newValue) {
            value = newValue;
            editor.dispatch({
                changes: {
                    from: 0,
                    to: editor.state.doc.length,
                    insert: dump(value),
                },
            });
        }
    }

    function getTargetLevel(): TargetLevel | undefined {
        const { doc } = editor.state;
        const tree = ensureSyntaxTree(editor.state, doc.length, 200);
        if (!tree) {
            return undefined;
        }

        const keyOf = (pair: SyntaxNode) => {
            const key = pair.getChild('Key');
            return key ? doc.sliceString(key.from, key.to).replace(/^(['"])(.*)\1$/, '$2') : undefined;
        };
        const mappingOf = (parent: SyntaxNode) => parent.getChild('BlockMapping') ?? parent.getChild('FlowMapping');
        const indentOf = (position: number) => /^\s*/.exec(doc.lineAt(position).text)![0];

        // keys of all entries around the cursor, outermost first
        const entryPath: string[] = [];
        for (let node: SyntaxNode | null = tree.resolveInner(editor.state.selection.main.head, -1); node; node = node.parent) {
            const key = node.name === 'Pair' ? keyOf(node) : undefined;
            if (key !== undefined) {
                entryPath.unshift(key);
            }
        }

        // follow the schema structure: property -> properties (map) or property -> oneOf -> properties (set), and
        // property -> of -> (the same) for the item of an array. Everything else (`dataType`, ...) holds no property
        // level, the cursor then counts for the level around it.
        const levels: string[][] = [[]];
        for (let i = 0; i < entryPath.length; ) {
            const prefix = [...levels[levels.length - 1], entryPath[i]];
            let next = i + 1;
            while (entryPath[next] === 'of') {
                prefix.push('of');
                next++;
            }
            if (entryPath[next] === 'properties') {
                levels.push([...prefix, 'properties']);
                i = next + 1;
            } else if (entryPath[next] === 'oneOf' && entryPath[next + 1] === 'properties') {
                levels.push([...prefix, 'oneOf', 'properties']);
                i = next + 2;
            } else {
                break;
            }
        }

        const root = tree.topNode.getChild('Document');
        const resolve = (path: string[]): TargetLevel | undefined => {
            let mapping = root ? mappingOf(root) : null;
            let owner: SyntaxNode | null = null; // entry that holds the mapping
            for (const key of path) {
                const pair: SyntaxNode | undefined = mapping?.name === 'BlockMapping' ? mapping.getChildren('Pair').find((p) => keyOf(p) === key) : undefined;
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
        };

        for (let i = levels.length - 1; i >= 0; i--) {
            const target = resolve(levels[i]);
            if (target) {
                return target;
            }
        }
        return undefined;
    }

    function insert(text: string, range: TextRange = editor.state.selection.main) {
        editor.dispatch({
            changes: { from: range.from, to: range.to, insert: text },
            selection: { anchor: range.from + text.length - text.trimStart().length },
            scrollIntoView: true,
        });
        editor.focus();
    }

    onReady?.({ getTargetLevel, getText: () => editor.state.doc.toString(), insert });

    return {
        update({ value, theme }: Pick<EditorParams<T>, 'value' | 'theme'>) {
            updateValue(value);
            updateTheme(theme);
        },
        destroy() {
            editor.destroy();
        },
    };
}
