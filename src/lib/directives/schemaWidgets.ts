import { type EditorState, StateField, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, WidgetType } from '@codemirror/view';
import type { PropertyWidgetHandlers } from './schema-editor.type';
import { ARRAY_KEY, listLevels } from './schemaLevels';

const ADD_BAR_BASE_SIDE = 1000;

/**
 * Buttons inside the YAML editor of a collection schema: an edit button at the end of the key line of every property
 * and an "Add property" bar below every entry (between two properties and at the end of the level), also below an
 * empty `properties:` and in an empty document. A click hands the level and key over, the cursor does not matter.
 */

function button(icon: string, label: string, onclick: (event: MouseEvent) => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'cm-property-button';
    element.setAttribute('aria-label', label);
    element.innerHTML = `<i class="bx ${icon} small"></i> ${label}`;
    element.addEventListener('click', onclick);
    return element;
}

class EditWidget extends WidgetType {
    constructor(
        private readonly path: string[],
        private readonly key: string,
        private readonly onclick: () => void,
    ) {
        super();
    }

    eq(other: EditWidget) {
        return other.key === this.key && other.path.join('\0') === this.path.join('\0');
    }

    toDOM() {
        const element = button('bx-pencil', 'Edit', this.onclick);
        element.style.paddingLeft = `6px`;
        return element;
    }

    // the button handles its own events, the editor must not move the cursor
    ignoreEvent() {
        return true;
    }
}

class AddWidget extends WidgetType {
    constructor(
        private readonly path: string[],
        private readonly indent: string,
        private readonly handlers: PropertyWidgetHandlers,
        /** The new property goes behind this entry, `undefined` for an empty level. */
        private readonly afterKey?: string,
    ) {
        super();
    }

    eq(other: AddWidget) {
        return other.indent === this.indent && other.afterKey === this.afterKey && other.path.join('\0') === this.path.join('\0');
    }

    toDOM() {
        const element = document.createElement('div');
        element.className = 'cm-property-add';
        // the left padding of a line (6px) plus the indentation of the level, in the width of a character
        element.style.paddingLeft = `calc(6px + ${this.indent.length}ch)`;
        const add = button('bx-plus', 'Add', (event) => this.handlers.onAdd(this.path, event, this.afterKey));
        element.append(add);
        return element;
    }

    ignoreEvent() {
        return true;
    }
}

function build(state: EditorState, handlers: PropertyWidgetHandlers): DecorationSet | undefined {
    const found = listLevels(state);
    if (!found) {
        return undefined;
    }
    const { levels, items } = found;
    const decorations: Range<Decoration>[] = [];
    for (const { path, indent, entries, addAt } of levels) {
        const addWidget = (parent?: string) => new AddWidget(path, indent, handlers, parent);
        const editWidget = (key: string) => new EditWidget(path, key, () => handlers.onEdit(path, key));
        const addBarSide = ADD_BAR_BASE_SIDE - path.length;
        for (const { key, lineEnd, endAt } of entries) {
            decorations.push(Decoration.widget({ widget: editWidget(key), side: 1 }).range(lineEnd));
            decorations.push(Decoration.widget({ widget: addWidget(key), side: addBarSide, block: true }).range(endAt));
        }
        if (!entries.length) {
            decorations.push(Decoration.widget({ widget: addWidget(), side: addBarSide, block: true }).range(addAt));
        }
    }
    for (const { path, lineEnd } of items) {
        // TODO widget factory should not know anything about this detail anyways. Maybe rethink widget build.
        decorations.push(Decoration.widget({ widget: new EditWidget(path, ARRAY_KEY, () => handlers.onEdit(path, null)), side: 1 }).range(lineEnd));
    }
    return Decoration.set(decorations, true);
}

// TODO should be more obvious that this is the only export and this is kind of a builder or element creator
export function propertyWidgets(handlers: PropertyWidgetHandlers) {
    // block widgets must come from a state field, not from a view plugin
    const field = StateField.define<DecorationSet>({
        create: (state) => build(state, handlers) ?? Decoration.none,
        // if the tree is not usable for a moment, keep the old buttons where they were
        update: (value, transaction) =>
            transaction.docChanged ? (build(transaction.state, handlers) ?? value.map(transaction.changes)) : value,
        provide: (field) => EditorView.decorations.from(field),
    });

    const theme = EditorView.baseTheme({
        // they should not look like buttons: no box, no outline, small and faint until the mouse is over them
        '.cm-property-button': {
            cursor: 'pointer',
            border: 'none',
            background: 'none',
            color: 'inherit',
            opacity: '0.35',
            padding: '0',
            margin: '0',
            fontSize: '0.8em',
            lineHeight: 'inherit',
            outline: 'none',
        },
        '.cm-property-button:focus, .cm-property-button:focus-visible': { outline: 'none' },
        '.cm-property-button:hover': { opacity: '1' },
        '.cm-property-add': { padding: '0.1em 0' },
    });
    return [field, theme];
}
