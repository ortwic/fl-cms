<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import { BehaviorSubject } from "rxjs";
    import yaml from 'js-yaml';
    import objectHash from 'object-hash';
    import { createTable } from '../../common/table/table.action';
    import { Tabulator, type CellComponent, type ColumnDefinition } from "tabulator-tables";
    import type { CMSType } from '../../../packages/firecms_core/types/properties.simple';
    import { currentClientUser$ } from "../../../stores/app.store";
    import { arrayToNestedRecord, arrayToRecord, objectToIterableArray } from "../../../utils/content.helper";
    import Expand from "../../common/ui/Expand.svelte";
    import InfoIcon from "../../common/ui/InfoIcon.svelte";
    import { HELPER_ID } from '../../../models/content.type';
    import { toKeyPreview } from '../../../utils/string.helper';
    import { showError, showWarn } from '../../../stores/notification.store';

    interface Props {
        record: Record<string, string | Record<string, string>>;
        columns: boolean | string[];
        title: string;
        open?: boolean;
        /** Commands of the frame around the table, shown in its header. */
        commands?: Snippet;
        disabled?: boolean;
        description?: string;
        onupdate?: (map: Record<string, CMSType>) => void;
    }

    let { record, columns, title, open = true, commands, disabled: locked = false, description, onupdate }: Props = $props();

    let isOpen = $state(untrack(() => open));

    const disabled = $derived(locked || !$currentClientUser$);
    
    let currentTable: Tabulator | undefined;

    const KEY_NAME = 'key';
    const UNFOLD_DELAY_MS = 500;
    const VAL_NAME = 'value';
    const data$ = new BehaviorSubject<Record<string, unknown>[]>([]);
    const recordHash = $derived(objectHash(record ?? null));

    // only changed content reaches the table, otherwise it would drop a row which has no key yet
    $effect(() => {
        recordHash;
        data$.next(untrack(() => objectToIterableArray(record, Array.isArray(columns) ? columns : VAL_NAME, KEY_NAME)
            .filter((row) => row[KEY_NAME] !== HELPER_ID)
        ));
    });
    const column = (field: string, definition: Partial<ColumnDefinition> = {}): ColumnDefinition => ({ 
        field,
        title: field,
        resizable: true, 
        sorter: 'string',
        ...definition
    });

    function getColumns(): ColumnDefinition[] {
        const valueMap = Array.isArray(columns) ? columns : [VAL_NAME];
        const width = `${72 / valueMap.length}%`;
        return [
            { title: '', field: '', formatter: removeItemElement },
            column(KEY_NAME, {
                editor: 'input',
                editable(cell: CellComponent) {
                    return !disabled && !cell.getValue();
                },
                cellEdited: rejectReservedKey
            }),
            ...valueMap.map(key => column(key, { 
                width,
                editor: 'input',
                editable: (cell) => !disabled && hasValidKey(cell) && typeof cell.getValue() !== 'object',
                cellEdited: (cell: CellComponent) => update(cell.getTable()),
                formatter: (cell: CellComponent) => {
                    const value = cell.getValue();
                    if (typeof value === 'object' && !Array.isArray(value)) {
                        return yaml.dump(value).replace(/\n/g, '<br>');
                    }
                    return value ? value : '';
                }
            }))
        ];
    }

    function rejectReservedKey(cell: CellComponent) {
        if (cell.getValue() === HELPER_ID) {
            showWarn(`'${HELPER_ID}' is a reserved name.`);
            cell.setValue('');
        }
    }

    function hasValidKey(cell: CellComponent): boolean {
        return Boolean(cell.getRow().getData()[KEY_NAME]);
    }

    async function addElement(table: Tabulator) {
        const alreadyAdded = table.getData().some(d => !d[KEY_NAME]);
        const row = alreadyAdded ? table.getRows().at(-1)
            : await table.addRow({ [KEY_NAME]: '' });
        setTimeout(() => row?.getCell(KEY_NAME).getElement().focus());
    }

    /** The new row has to be seen, so a collapsed table unfolds first. */
    function addVisibleElement() {
        const table = currentTable;
        if (table && isOpen) {
            addElement(table);
        } else if (table) {
            isOpen = true;
            // the table redraws while it unfolds, which would cancel the editor of the new row
            setTimeout(() => addElement(table), UNFOLD_DELAY_MS);
        }
    }

    function removeItemElement(cell: CellComponent) {
        const div = document.createElement('div');
        const button = document.createElement('button');
        button.classList.add('icon', 'clear');
        button.title = 'Remove element';
        button.disabled = disabled;
        button.innerHTML = `<i class="bx bx-trash"></i>`;
        button.addEventListener('click', () => {
            cell.getRow().delete();
            update(cell.getTable());
        });
        
        div.appendChild(button);

        const value = cell.getValue();
        if (value) {
            const span = document.createElement('span');
            span.innerText = cell.getValue();
            div.appendChild(span);
        }
        return div;
    }

    function update(table: Tabulator) {
        const data = table.getData();
        const map = Array.isArray(columns) 
            ? arrayToNestedRecord(data, KEY_NAME, columns)
            : arrayToRecord(data, KEY_NAME, VAL_NAME);
        onupdate?.(map);
    }

</script>

<Expand bind:open={isOpen} preview={toKeyPreview(record)}>
    {#snippet header()}
    <span class="x-flex-full">
        <span><span class={commands ? 'clear small emphasis' : 'emphasis no-wrap center'}>{title}</span><InfoIcon text={description} /></span>
        <div class="commands">
            <button class="icon clear" {disabled} title="Add element" onclick={() => addVisibleElement()}>
                <!-- next to the commands of the frame a plain plus would be ambiguous -->
                <i class="bx {commands ? 'bx-list-plus' : 'bx-plus'}"></i>
            </button>
            {@render commands?.()}
        </div>
    </span>
    {/snippet}
    <div>
        <div use:createTable={{
            idField: KEY_NAME,
            index: KEY_NAME,
            columns: getColumns(),
            data$,
            persistenceID: title, 
            onInit: ({ table }) => currentTable = table,
            onError: (err) => showError(`${err}`)
        }}></div>
    </div>
</Expand>

<style lang="scss">
    /* the commands of the frame come in a block of their own */
    .commands {
        display: flex;
    }
</style>