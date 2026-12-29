<script lang="ts">
    import Select from '../common/ui/Select.svelte';
    import type { ManagedUser } from '../../../../functions/src/managed-user';

    interface Props {
        users: ManagedUser[];
        ownUid: string;
        onrolechanged: (uid: string, role: string | null) => void;
    }

    let { users, ownUid, onrolechanged }: Props = $props();

    const NO_ROLE = '';
    const ROLES = [NO_ROLE, 'admin'];

    // a role set by someone else stays visible
    function roleOptions(user: ManagedUser) {
        const roles = [...new Set([...ROLES, user.role ?? NO_ROLE])];
        return roles.map((role) => ({ id: role, label: role || '–' }));
    }
</script>

<table>
    <thead>
        <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
        </tr>
    </thead>
    <tbody>
        {#each users as user (user.uid)}
            <tr class:disabled={user.disabled}>
                <td>{user.displayName ?? '–'}</td>
                <td title={user.uid}>{user.email ?? user.uid}</td>
                <td>
                    <Select value={user.role ?? NO_ROLE} options={roleOptions(user)} disabled={user.uid === ownUid}
                        onchanged={(role) => onrolechanged(user.uid, role || null)} />
                </td>
            </tr>
        {/each}
    </tbody>
</table>

<style>
    table {
        margin: 0 auto;
        border-collapse: collapse;
    }

    th, td {
        padding: .4em 1em;
        text-align: left;
    }

    .disabled {
        opacity: .5;
    }
</style>
