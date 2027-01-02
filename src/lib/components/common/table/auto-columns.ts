import type { ColumnDefinition, CellComponent, Editor, MenuObject } from "tabulator-tables";
import type { AnyProperty, BlockSetProperty, FileProperty, MapProperty, StringProperty } from "../../../packages/firecms_core/types/properties.simple";
import { arrayInputEditor, autoFilter, createImagePreview, createLinkPreview, createMarkdown, createPlainText, dateInputEditor, fitsArrayInput, fitsTextInput, label, timestamp } from "./templates";
import type { ColumnOptions } from "../../../models/column.type";
import type { SectionType } from "../../../models/content.type";
import type { Collection } from "../../../models/schema.type";
import { sortByOrder, toEnumEntries } from "../../../utils/content.helper";
import { toReadableValue } from "../../../utils/firestore-values";
import { isBlockSetProperty, isFileType, isUrlProperty, isMarkdown } from "../../../utils/property-type";

export function prepareColumnDefinitions<T>(schema: Collection | null, options: ColumnOptions<T>): ColumnDefinition[] {
    const columns = actionColumns(options);
    return sortByOrder(schema?.properties as Record<string, AnyProperty> ?? [])
        .sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity))
        .reduce((acc, [field, prop]) => {
            const custom = getCustomDefinitionByType(field, prop, options);
            columns.push({
                field,
                title: field,
                titleFormatter: 'plaintext',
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
                        values,
                        itemFormatter: createPlainText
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

        const toChoices = (enumValues: Parameters<typeof toEnumEntries>[0]) => toEnumEntries(enumValues)
            .map(({ id, label }) => ({ label, value: prop.dataType === 'number' ? Number(id) : String(id) }));
        const labelOfChoice = (choices: ReturnType<typeof toChoices>, value: unknown) =>
            choices.find((choice) => String(choice.value) === String(value))?.label ?? String(value ?? '');
        /** Cells hold the id, everything the user reads is the label. */
        const choiceColumn = (enumValues: Parameters<typeof toEnumEntries>[0]): Partial<ColumnDefinition> => {
            const choices = toChoices(enumValues);
            return {
                formatter: (cell: CellComponent) => createPlainText(labelOfChoice(choices, previewFormatter(cell))),
                headerFilter: 'list',
                headerFilterParams: { values: choices, clearable: true, itemFormatter: createPlainText },
                headerFilterFunc: '=',
                ...editor('list', choices)
            };
        };

        const textFormatter = (cell: CellComponent) => {
            const value = previewFormatter(cell);
            // objects such as references have no text to show
            return createPlainText(typeof value === 'object' ? '' : value);
        };
        /** For objects of Firestore: shown, sorted and filtered by their text, not editable inline. */
        const readableColumn = (): Partial<ColumnDefinition> => {
            const textOf = (value: unknown) => String(toReadableValue(value) ?? '');
            return {
                formatter: (cell: CellComponent) => createPlainText(textOf(previewFormatter(cell))),
                sorter: (a: unknown, b: unknown) => textOf(a).localeCompare(textOf(b)),
                headerFilter: 'input',
                headerFilterFunc: (term: string, value: unknown) => textOf(value).toLowerCase().includes(term.toLowerCase())
            };
        };
        const markdownFormatter = (cell: CellComponent) => {
            const value = previewFormatter(cell);
            return createMarkdown(value);
        };
        const itemColumn = (itemProperty: AnyProperty): Partial<ColumnDefinition> => ({
            formatter(cell: CellComponent) {
                const items = previewFormatter(cell) as object;
                return aggregateReduce(itemProperty, items);
            }
        });
        const blockColumn = (blockSetProperty: AnyProperty): Partial<ColumnDefinition> => ({
            formatter(cell: CellComponent) {
                const blocks = (previewFormatter(cell) ?? []) as SectionType[];
                // one record per block, so that every block is shown by the property of its type
                const blocksByType = blocks.map((block) => ({ [block.type]: block.value }));
                return aggregateReduce(blockSetProperty, blocksByType);
            }
        });

        switch (prop.dataType) {
            case 'boolean':
                return { formatter: 'tickCross', ...editor('tickCross') };

            case 'number':
                // the plain input editor would hand over the typed text, the number editor converts it
                if (prop.enumValues) {
                    return { sorter: 'number', ...choiceColumn(prop.enumValues) };
                }
                return { formatter: textFormatter, sorter: 'number', ...editor('number') };

            // objects, the text editor would replace them
            case 'reference':
            case 'geopoint':
                return readableColumn();

            case 'date':
                return { ...timestamp(), ...(prop.autoValue ? {} : editor(dateInputEditor)) };
            
            case 'array':
                if (prop.of?.dataType === 'string') {
                    const choices = toChoices((prop.of as StringProperty).enumValues);
                    return {
                        ...label((item) => labelOfChoice(choices, item)),
                        ...editor(arrayInputEditor),
                        editable: fitsArrayInput
                    };
                }

                return isBlockSetProperty(prop) ? blockColumn(prop) : itemColumn(prop.of as AnyProperty);
            
            case 'set':
                return blockColumn(prop);
                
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
                            return createImagePreview(cell.getValue(), prop.name);
                        }
                        return createLinkPreview(previewFormatter(cell), prop);
                    }
                };

            case 'file':
                return {
                    formatter(cell: CellComponent) {
                        if (prop.dataType === 'file' && prop.preview === 'image') {
                            return createImagePreview(cell.getValue(), prop.name);
                        }
                        return createLinkPreview(previewFormatter(cell), prop);
                    }
                };
        
            default:
                if (prop.dataType === 'string' && prop.enumValues) {
                    return choiceColumn(prop.enumValues);
                }

                return { 
                    formatter: isMarkdown(prop) ? markdownFormatter : textFormatter,
                    ...editor('input'),
                    editable: fitsTextInput
                };
        }
    }

    function aggregateReduce(prop: AnyProperty, value: object): HTMLElement {
        const span = document.createElement('div');
        span.classList.add('x-flex');
        span.style.gap = '.1em';
        return aggregate(prop, value)
            .reduce((acc, e) => {
                acc.appendChild(e);
                return acc;
            }, span);
    }

    function aggregate(prop: AnyProperty, rawValue: object, key?: string): HTMLElement[] {
        const value = toReadableValue(rawValue) as object;
        if (typeof value === 'string' && (isUrlProperty(prop, 'image') || isFileType(prop, 'image'))) {
            return [createImagePreview(value, prop.name)];
        } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            if (isMarkdown(prop)) {
                return [createMarkdown(value)];
            } else {
                const span = document.createElement('span');
                span.classList.add('no-wrap', 'label');
                span.setAttribute('title', prop?.name ?? '');
                if (key) {
                    const caption = document.createElement('span');
                    caption.classList.add('caption');
                    caption.textContent = `${key}:`;
                    span.append(caption, ' ');
                }
                span.append(String(value));
                return [span];
            }
        } else if (value && Array.isArray(value)) {
            return value.flatMap(item => aggregate(prop, item));
        } else if (value && typeof value === 'object') {
            const props = (prop as BlockSetProperty)?.oneOf?.properties 
                ?? (prop as MapProperty)?.properties;
            // the fields of a map follow `order`, blocks keep the sequence of the content
            const fields = (prop as MapProperty)?.properties as Record<string, AnyProperty> | undefined;
            const orderOf = (name: string) => fields?.[name]?.order ?? Number.MAX_SAFE_INTEGER;
            return Object.entries(value)
                .filter(([name]) => name !== '__id')
                .sort(([a], [b]) => orderOf(a) - orderOf(b))
                .reduce((acc, [k, v]) => {
                    acc.push(...aggregate(props?.[k] as AnyProperty, v, k));
                    return acc;
                }, [] as Array<HTMLElement>)
                .filter(Boolean);
        }
        return [];
    }
}
