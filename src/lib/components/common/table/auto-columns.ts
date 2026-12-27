import { getProcessor } from "bytemd";
import type { ColumnDefinition, CellComponent, Editor, MenuObject } from "tabulator-tables";
import type { AnyProperty, BlockSetProperty, FileProperty, MapProperty } from "../../../packages/firecms_core/types/properties.simple";
import { arrayInputEditor, autoFilter, label, timestamp } from "./templates";
import type { ColumnOptions } from "../../../models/column.type";
import type { SectionType } from "../../../models/content.type";
import type { Collection } from "../../../models/schema.type";
import { showError } from "../../../stores/notification.store";
import { currentStorage$ } from "../../../stores/storage/storage.service";
import { arrayToSectionMap, sortByOrder, toEnumEntries } from "../../../utils/content.helper";
import { isFileType, isUrlProperty, isMarkdown } from "../../../utils/property-type";
import { getCurrentValue } from "../../../utils/rx.helper";
import { isRelativeUrl } from "../../../utils/string.helper";
import { ICONS, isLoadable, kindOf, labelOf, youtubeThumbnail, type Kind } from "../../../utils/url-preview";

export function prepareColumnDefinitions<T>(schema: Collection | null, options: ColumnOptions<T>): ColumnDefinition[] {
    const columns = actionColumns(options);
    return sortByOrder(schema?.properties as Record<string, AnyProperty> ?? [])
        .sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity))
        .reduce((acc, [field, prop]) => {
            const custom = getCustomDefinitionByType(field, prop, options);
            columns.push({
                field,
                title: field,
                resizable: true,
                sorter: 'string',
                width: prop.columnWidth,
                maxWidth: options?.maxWidth,
                headerMenu: [],
                headerFilter: 'input',
                ...autoFilter(),
                ...custom
            });
            return acc;
        }, columns);

    function actionColumns<T>(options: ColumnOptions<T>): ColumnDefinition[] {
        return options.actions?.map((item, i) => {
            const { label, disabled, action, menu, title } = item as MenuObject<CellComponent> & { title?: string };
            return {
                field: `__action_${i}`,
                title: '',
                headerSort: false,
                clickMenu: menu,
                formatter(cell: CellComponent) {
                    const element = cell.getElement();
                    element.style.padding = '0';
                    element.style.textAlign = 'center';
                    element.style.cursor = 'pointer';

                    if (action) {
                        const button = document.createElement('button');
                        button.classList.add('icon', 'clear');
                        button.disabled = typeof disabled === 'function' ? disabled(cell) : disabled ?? false;
                        button.innerHTML = `${label}`;
                        button.title = title ?? '';
                        button.addEventListener('click', (ev) => action(ev, cell));
                        return button;
                    }
                    return `${label}`;
                }
            };
        }) ?? [];
    }

    function getCustomDefinitionByType<T>(field: string, prop: AnyProperty, options: ColumnOptions<T>): Partial<ColumnDefinition> {
        const previewFormatter = (cell: CellComponent) => {
            const element = cell.getElement();
            element.classList.add('content-preview');
            element.style.maxHeight = options?.maxHeight ? `${options.maxHeight}px` : 'auto';
            return cell.getValue();
        };
        const getAffectedRowIds = <T>(cell: CellComponent, idField: string & keyof T): string[] => {
            const table = cell.getTable();
            const selectedRows = table.getSelectedRows();
            const editedRow = cell.getRow();
            const rows = selectedRows.length > 1 && selectedRows.includes(editedRow)
                ? selectedRows
                : [editedRow];
            return rows.map(row => row.getData()[idField]);
        };
        const editor = <TValue>(editor: Editor, values?: TValue[]): Partial<ColumnDefinition> => {
            if (!prop.readOnly) {
                return {
                    editor,
                    editorParams: {
                        values
                    },
                    cellEdited(cell: CellComponent) {
                        if (options?.updateHandler) {
                            const ids = getAffectedRowIds(cell, options.idField);
                            // the number editor reports a cleared cell as empty text
                            const isCleared = prop.dataType === 'number' && cell.getValue() === '';
                            options.updateHandler(ids, field as keyof T, isCleared ? null : cell.getValue());
                        }
                    }
                };
            }
            return {};
        }

        switch (prop.dataType) {
            case 'boolean':
                return { formatter: 'tickCross', ...editor('tickCross') };

            case 'number':
                // the plain input editor would hand over the typed text, the number editor converts it
                if (prop.enumValues) {
                    const numbers = toEnumEntries(prop.enumValues).map((entry) => Number(entry.id));
                    return { formatter: previewFormatter, ...editor('list', numbers) };
                }
                return { formatter: previewFormatter, ...editor('number') };

            case 'date':
                return timestamp();
            
            case 'array':
                if (prop.of?.dataType === 'string') {
                    return {
                        ...label(),
                        ...editor(arrayInputEditor),
                    };
                }

                return {
                    formatter(cell: CellComponent) {
                        const value = previewFormatter(cell) as SectionType[];
                        const map = arrayToSectionMap(value);
                        return aggregateReduce(prop.of, map);
                    }
                }
            
            case 'set':
                return {
                    formatter(cell: CellComponent) {
                        const value = previewFormatter(cell) as SectionType[];
                        const map = arrayToSectionMap(value);
                        return aggregateReduce(prop, map);
                    }
                }
                
            case 'map':
                return {
                    formatter(cell: CellComponent) {
                        const value = previewFormatter(cell);
                        return aggregateReduce(prop, value);
                    }
                };

            case 'url':
                return {
                    formatter(cell: CellComponent) {
                        if (prop.dataType === 'url' && prop.url === 'image') {
                            return previewImage(cell.getValue(), prop.name);
                        }
                        return previewLink(previewFormatter(cell), prop);
                    }
                };

            case 'file':
                return {
                    formatter(cell: CellComponent) {
                        if (prop.dataType === 'file' && prop.preview === 'image') {
                            return previewImage(cell.getValue(), prop.name);
                        }
                        return previewLink(previewFormatter(cell), prop);
                    }
                };
        
            default:
                if (prop.dataType === 'string' && prop.enumValues) {
                    const values = toEnumEntries(prop.enumValues).map((entry) => entry.id);
                    return {
                        formatter: previewFormatter,
                        ...editor('list', values)
                    };
                }

                return { 
                    formatter: previewFormatter,
                    ...editor('input')
                };
        }
    }

    function aggregateReduce(prop: AnyProperty, value: Record<string, unknown>): HTMLElement {
        const span = document.createElement('div');
        span.classList.add('x-flex');
        span.style.gap = '.1em';
        return aggregate(prop, value)
            .reduce((acc, e) => {
                acc.appendChild(e);
                return acc;
            }, span);
    }

    function aggregate(prop: AnyProperty, value: object, key?: string): HTMLElement[] {
        if (typeof value === 'string' && (isUrlProperty(prop, 'image') || isFileType(prop, 'image'))) {
            return [previewImage(value, prop.name)];
        } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            const span = document.createElement('span');
            if (isMarkdown(prop)) {
                // the processor removes scripts and event handlers from the rendered HTML
                span.innerHTML = getProcessor({}).processSync(String(value)).toString();
            } else {
                span.classList.add('no-wrap', 'label');
                span.setAttribute('title', prop?.name ?? '');
                if (key) {
                    const caption = document.createElement('span');
                    caption.classList.add('caption');
                    caption.textContent = `${key}:`;
                    span.append(caption, ' ');
                }
                span.append(String(value));
            }
            return [span];
        } else if (value && Array.isArray(value)) {
            return value.flatMap(item => aggregate(prop, item));
        } else if (value && typeof value === 'object') {
            const props = (prop as BlockSetProperty)?.oneOf?.properties 
                ?? (prop as MapProperty)?.properties;
            return Object.entries(value)
                .reduce((acc, [k, v]) => {
                    acc.push(...aggregate(props?.[k] as AnyProperty, v, k));
                    return acc;
                }, [] as Array<HTMLElement>)
                .filter(Boolean);
        }
        return [];
    }

    /** A thumbnail for images and YouTube, otherwise an icon with a short name. It opens in a new tab. */
    function previewLink(value: unknown, prop: AnyProperty): HTMLElement {
        const text = typeof value === 'string' ? value : '';
        // only a file field holds paths of the storage
        const isStoragePath = prop.dataType === 'file' && text !== '' && isRelativeUrl(text);
        if (!isStoragePath && !isLoadable(text)) {
            // anything else is shown as text and must not be read as HTML
            const plain = document.createElement('span');
            plain.textContent = String(value ?? '');
            return plain;
        }
        const link = document.createElement('a');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.title = text;
        if (isStoragePath) {
            resolveFileUrl(text).then(url => link.href = url).catch(showFileError(text));
        } else {
            link.href = text;
        }
        const hint: unknown = prop.dataType === 'url' ? prop.url : (prop as FileProperty).preview;
        const fallback: Kind = isStoragePath ? 'file' : 'website';
        const kind = kindOf(text, typeof hint === 'string' ? hint as Kind : fallback);
        if (kind === 'image') {
            link.appendChild(previewImage(text));
        } else if (kind === 'youtube') {
            link.appendChild(previewImage(youtubeThumbnail(text), 'YouTube preview'));
        } else {
            const icon = document.createElement('i');
            icon.className = `bx bx-${ICONS[kind] ?? (kind === 'video' ? 'video' : 'file')}`;
            link.append(icon, ` ${isStoragePath ? text.split('/').pop() : labelOf(text, kind)}`);
        }
        return link;
    }

    function showFileError(path: string) {
        return (error: Error) => showError(`Unable to load file '${path}': ${error.message}`);
    }

    function resolveFileUrl(path: string): Promise<string> {
        return Promise.resolve()
            .then(() => getCurrentValue(currentStorage$, 'currentStorage$').getFileUrl(path));
    }

    function previewImage(value: string, alt?: string): HTMLElement {
        const img = document.createElement('img');
        img.classList.add('preview');
        if (isRelativeUrl(value)) {
            resolveFileUrl(value)
                .then(url => img.setAttribute('src', url))
                .catch(showFileError(value));
            img.setAttribute('alt', `Resolving path ${value}`);
        } else {
            img.setAttribute('src', value);
            img.setAttribute('alt', alt ?? '');
        }
        return img;
    }
}


