<script lang="ts">
    import type { Observable } from 'rxjs';
    import type { CellComponent, ColumnDefinition } from 'tabulator-tables';
    import type { ManagedUser } from '../../../../functions/src/types';
    import { ADMIN_ROLE, EDITOR_ROLE, NO_ROLE } from '../../../../functions/src/types';
    import { createTable } from '../common/table/table.action';
    import { showError } from '../../stores/notification.store';

    interface Props {
        users$: Observable<ManagedUser[]>;
        ownUid: string;
        onrolechanged: (uid: string, role: string | null) => void;
    }

    let { users$, ownUid, onrolechanged }: Props = $props();

    const KEY_NAME = 'uid';

    function getColumns(): ColumnDefinition[] {
        return [
            { title: 'UID', field: 'uid', resizable: true, sorter: 'string' },
            { title: 'Name', field: 'displayName', resizable: true, sorter: 'string' },
            { title: 'Email', field: 'email', resizable: true, sorter: 'string' },
            { 
                title: 'Role', 
                field: 'role', 
                resizable: true, 
                sorter: 'string', 
                editor: 'list', 
                // nobody changes their own role, the function rejects it
                editable: (cell: CellComponent) => cell.getRow().getData()['uid'] !== ownUid,
                editorParams: {
                    values: roleOptions()
                },
                cellEdited(cell: CellComponent) {
                    const uid = cell.getRow().getData()['uid'];
                    const newRole = cell.getValue();
                    onrolechanged(uid, newRole);
                }
            },
        ];
    }

    function roleOptions() {
        const roles = [...new Set([NO_ROLE, ADMIN_ROLE, EDITOR_ROLE])];
        return roles.map((role) => ({ id: role, label: role || 'guest' }));
    }
</script>

<div>
    <div use:createTable={{
        idField: KEY_NAME,
        index: KEY_NAME,
        columns: getColumns(),
        data$: users$,
        onError: (err) => showError(`${err}`)
    }}></div>
</div>
