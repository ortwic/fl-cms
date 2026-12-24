import type { ColumnComponent, ColumnDefinition, MenuObject } from "tabulator-tables";
import type { TableView } from "../table.action";

const CHOOSE_COLUMNS_LABEL = 'Choose columns';

const toggleVisibilityItem = (column: ColumnComponent): MenuObject<ColumnComponent> => {
    const label = document.createElement('span');
    label.classList.add(column.isVisible() ? 'fa-check-square' : 'fa-square');
    label.textContent = column.getDefinition().title;
    return {
        label,
        action() {
            column.toggle();
            if (column.isVisible()) {
                label.classList.replace('fa-square', 'fa-check-square');
            } else {
                label.classList.replace('fa-check-square', 'fa-square');
            }
        },
    };
};

function isRequired(def: ColumnDefinition): boolean {
  if (Array.isArray(def.validator)) {
    return 'required' in def.validator;
  }
  return def.validator === 'required';
}

export function appendColumnSelectorMenu(view: TableView) {
    const columnSelectors = view.table.getColumns()
      .filter(c => !isRequired(c.getDefinition()))
      .map(column => toggleVisibilityItem(column));

    view.columns?.filter(c => c.headerMenu).forEach(c => {
      if (Array.isArray(c.headerMenu)) {
        // keep other entries (e.g. "Group by"), only replace a previous column chooser
        const index = c.headerMenu.findIndex(item => 'label' in item && item.label === CHOOSE_COLUMNS_LABEL);
        if (index >= 0) {
          c.headerMenu.splice(index, 1);
        }
        c.headerMenu.push({
          label: CHOOSE_COLUMNS_LABEL,
          menu: [ ...columnSelectors ]
        });
      }
    });
}