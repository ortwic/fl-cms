import yaml from 'js-yaml';
import { EditorView, basicSetup } from 'codemirror';
import { handleRefresh, stateExtensions } from 'codemirror-json-schema';
import { yamlSchemaLinter, yamlSchemaHover, yamlCompletion } from 'codemirror-json-schema/yaml';
import { autocompletion, CompletionContext } from '@codemirror/autocomplete';
import { indentLess, indentWithTab } from '@codemirror/commands';
import { yaml as yamlSupport } from '@codemirror/lang-yaml';
import { linter } from '@codemirror/lint';
import { Compartment, EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { highlightActiveLine, hoverTooltip, keymap } from '@codemirror/view';
import type { ActionReturn } from 'svelte/action';
import { debounce } from '../utils/input.helper';
import type { EditorParams, TextRange } from './schema-editor.type';
import { findEntry, findLevel } from './schema-yaml-tree';
import { createPropertyWidgets } from './schemaWidgets';

export function codemirror<T>(
    parent: HTMLElement,
    { value, theme, schema, readOnly = false, extensions, debounceInMs, onChanged, onError, onReady, widgets }: EditorParams<T>,
): ActionReturn<Pick<EditorParams<T>, 'value' | 'theme' | 'readOnly'>> {
    const themeCompartment = new Compartment();
    const readOnlyCompartment = new Compartment();
    const readOnlyExtension = (locked: boolean) => [EditorState.readOnly.of(locked), EditorView.editable.of(!locked)];
    const themeExtension = (theme: EditorParams<T>['theme']) => (theme === 'dark' ? oneDark : []);

    // An empty object is shown as an empty document: `yaml.dump({})` would give `{}`, a leftover of the JSON editor.
    const isEmptyObject = (obj: unknown) =>
        !!obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === 0;
    const dump = (obj: T) => (isEmptyObject(obj) ? '' : yaml.dump(obj, { styles: { '!!null': 'empty' } }));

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
            readOnlyCompartment.of(readOnlyExtension(readOnly)),
            ...(widgets ? [createPropertyWidgets(widgets)] : []),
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

    function updateReadOnly(locked: boolean) {
        if (readOnly !== locked) {
            readOnly = locked;
            editor.dispatch({
                effects: readOnlyCompartment.reconfigure(readOnlyExtension(readOnly)),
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

    function insert(text: string, range: TextRange) {
        editor.dispatch({
            changes: { from: range.from, to: range.to, insert: text },
            selection: { anchor: range.from + text.length - text.trimStart().length },
            scrollIntoView: true,
        });
        editor.focus();
    }

    function getLevel(path: string[], afterKey?: string) {
        const level = findLevel(editor.state, path);
        const previousEntry = afterKey === undefined ? undefined : findEntry(editor.state, path, afterKey);
        if (!level || !previousEntry) {
            return level;
        }
        const { to } = previousEntry.range;
        return { ...level, range: { from: to, to } };
    }

    onReady?.({
        focus: () => editor.focus(),
        getLevel,
        getEntry: (path, key) => findEntry(editor.state, path, key),
        getText: () => editor.state.doc.toString(),
        insert,
    });

    return {
        update({ value, theme, readOnly: locked = false }: Pick<EditorParams<T>, 'value' | 'theme' | 'readOnly'>) {
            updateValue(value);
            updateTheme(theme);
            updateReadOnly(locked);
        },
        destroy() {
            editor.destroy();
        },
    };
}
