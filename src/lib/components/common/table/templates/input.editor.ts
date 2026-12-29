
import type { CellComponent, Editor } from "tabulator-tables";
import { toDateInputValue, toStoredDate } from "../../../../utils/property-type";

const hasLineBreak = (value: unknown) => /[\r\n]/.test(String(value ?? ''));

/** A single line input removes line breaks. */
export const fitsTextInput = (cell: CellComponent) => !hasLineBreak(cell.getValue());

/** The array input separates its values by commas. */
export const fitsArrayInput = (cell: CellComponent) => [cell.getValue()]
    .flat()
    .every((value) => !hasLineBreak(value) && !String(value ?? '').includes(','));

export const arrayInputEditor: Editor = (cell, onRendered, success, cancel) => {
    const initialValue = (cell.getValue() as string[] | undefined) ?? [];
    let initialText = initialValue.join(', ');

    const input = document.createElement('input');
    input.setAttribute('type', 'text');
    input.style.padding = '4px';
    input.style.width = '100%';
    input.style.boxSizing = 'border-box';
    input.value = initialText;

    onRendered(() => {
        input.focus();
    });

    function onChange() {
        if (input.value === initialText) {
            cancel(undefined);
            return;
        }

        const values = input.value
            .split(',')
            .map(entry => entry.trim())
            .filter(entry => entry.length > 0);

        if (success(values)) {
            // prevent multiple change/blur-Event invokations from tabulator
            initialText = input.value;
        }
    }

    input.addEventListener('change', onChange);
    input.addEventListener('blur', onChange);
    input.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            onChange();
        } else if (e.key === 'Escape') {
            cancel(undefined);
        }
    });

    return input;
};

export const dateInputEditor: Editor = (cell, onRendered, success, cancel) => {
    const value = cell.getValue();
    let initialText = (value ? toDateInputValue(value, cell.getField()) : undefined) ?? '';

    const input = document.createElement('input');
    input.setAttribute('type', 'datetime-local');
    input.style.padding = '4px';
    input.style.width = '100%';
    input.style.boxSizing = 'border-box';
    input.value = initialText;

    onRendered(() => {
        input.focus();
    });

    // not on change: a typed date is already complete after the first digit of the year
    function commit() {
        if (input.value === initialText) {
            cancel(undefined);
        } else if (success(toStoredDate(input.value))) {
            // prevent multiple blur-Event invokations from tabulator
            initialText = input.value;
        }
    }

    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            commit();
        } else if (e.key === 'Escape') {
            // the blur of the removed input must not save the discarded date
            input.value = initialText;
            cancel(undefined);
        }
    });

    return input;
};
