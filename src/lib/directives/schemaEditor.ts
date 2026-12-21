import yaml from 'js-yaml';
import { EditorView, basicSetup } from 'codemirror';
import { handleRefresh, stateExtensions } from 'codemirror-json-schema';
import { yamlSchemaLinter, yamlSchemaHover, yamlCompletion } from 'codemirror-json-schema/yaml';
import { autocompletion, CompletionContext } from '@codemirror/autocomplete';
import { indentLess, indentWithTab } from '@codemirror/commands';
import { yaml as yamlSupport } from '@codemirror/lang-yaml';
import { linter } from '@codemirror/lint';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { highlightActiveLine, hoverTooltip, keymap } from '@codemirror/view';
import type { ActionReturn } from 'svelte/action';
import { debounce } from '../utils/input.helper';
import { entryPathAt, findEntry, findLevel, type PropertyEntry, type PropertyWidgetHandlers, type TargetLevel, type TextRange } from './schemaLevels';
import { propertyWidgets } from './schemaWidgets';

export type { PropertyEntry, PropertyWidgetHandlers, TargetLevel } from './schemaLevels';



/** Small interface of the editor for dialogs that insert YAML text. */
export interface EditorHandle {
    /** Level at the cursor (root, `map.properties`, `set.oneOf.properties`, or those of an array item below `of`), `undefined` if the YAML has no usable structure. */
    getTargetLevel(): TargetLevel | undefined;
    /** The level at `path`, `undefined` if the YAML has no such level or cannot take a new entry. */
    getLevel(path: string[]): TargetLevel | undefined;
    /** The entry `key` of the level at `path`. */
    getEntry(path: string[], key: string): PropertyEntry | undefined;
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
    /** Edit and add buttons inside the editor, none if left out. */
    widgets?: PropertyWidgetHandlers;
};

export function codemirror<T>(
    parent: HTMLElement,
    { value, theme, schema, extensions, debounceInMs, onChanged, onError, onReady, widgets }: EditorParams<T>,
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
            ...(widgets ? [propertyWidgets(widgets)] : []),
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
        const entryPath = entryPathAt(editor.state, editor.state.selection.main.head);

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

        for (let i = levels.length - 1; i >= 0; i--) {
            const target = findLevel(editor.state, levels[i]);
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

    onReady?.({
        getTargetLevel,
        getLevel: (path) => findLevel(editor.state, path),
        getEntry: (path, key) => findEntry(editor.state, path, key),
        getText: () => editor.state.doc.toString(),
        insert,
    });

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
