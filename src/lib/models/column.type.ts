import type { MenuObject, CellComponent, MenuSeparator } from "tabulator-tables";

export interface ColumnOptions<T> {
    idField: string & keyof T;
    maxWidth?: number;
    maxHeight?: number;
    actions?: Array<(MenuObject<CellComponent> & { title?: string }) | MenuSeparator>;
    updateHandler?: (ids: string[], field: keyof T, value: unknown) => void;
}