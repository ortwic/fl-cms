import { DateTime } from 'luxon';
import type { CellComponent, ColumnDefinition } from 'tabulator-tables';
import { createPlainText } from './text-elements';

export function image(): Partial<ColumnDefinition> { 
    return {
        formatter(cell: CellComponent) {
            const url = cell.getValue();
            const element = cell.getElement();
            element.classList.add('image');
            if (url) {
                element.style.backgroundImage = `url(${url})`;
            } else {
                element.classList.add('default');
            }
            return '&nbsp;';
        }
    }; 
};

export function url(): Partial<ColumnDefinition> { 
    return {
        formatter(cell: CellComponent) {
            const resource = cell.getValue();
            if (resource) {
                const a = document.createElement('a');
                a.setAttribute('href', resource);
                a.setAttribute('target', '_blank');
                try {
                    const url = new URL(resource);
                    a.text = `${url.hostname}${url.pathname}${url.search ?? url.hash}`;
                } catch (error) {
                    a.text = resource;
                }
                return a;
            }
        }
    } as Partial<ColumnDefinition>;
};

export function length(): Partial<ColumnDefinition> { 
    return {
        formatter: (cell: CellComponent): string => cell.getValue()?.length,
        formatterParams: { hideTitle: true }
    }; 
};

export function label(toText: (item: unknown) => string = String): Partial<ColumnDefinition> { 
    return {
        formatter(cell: CellComponent) {
            const element = cell.getElement();
            element.style.whiteSpace = 'normal';
            element.style.lineHeight = '150%';

            const value = cell.getValue();
            const tags = document.createElement('span');
            if (value?.length) {
                for (const item of [value].flat()) {
                    const text = toText(item);
                    const tag = createPlainText(text);
                    tag.classList.add('label');
                    tags.append(tag, ' ');
                }
            }
            return tags;
        },
    } as Partial<ColumnDefinition>; 
};

export function timestamp(): Partial<ColumnDefinition> { 
    return {
        formatter(cell: CellComponent): string | HTMLElement {
            const value = cell.getValue();
            // set locally before the stored timestamp is read back
            if (value instanceof Date) {
                return DateTime.fromJSDate(value).toFormat('yyyy-MM-dd HH:mm:ss');
            }
            if (value && typeof value === 'object') {
                const isFirebaseTimestamp = 'toDate' in value && value.toDate instanceof Function;
                if (isFirebaseTimestamp) {
                    return DateTime.fromJSDate(value.toDate()).toFormat('yyyy-MM-dd HH:mm:ss');
                }
                if ('seconds' in value && +value.seconds) {
                    return DateTime.fromSeconds(+value.seconds).toFormat('yyyy-MM-dd HH:mm:ss');
                }
            }
            return createPlainText(value);
        },
    }; 
};

/** Like the default of Tabulator, but with the value as text. Only the count is a `span`, the theme styles those. */
export function createGroupHeader(value: unknown, count: number): HTMLElement {
    const header = document.createElement('div');
    header.classList.add('group-header');
    const itemCount = createPlainText(`(${count} ${count === 1 ? 'item' : 'items'})`);
    header.append(String(value ?? ''), itemCount);
    return header;
}
