<script lang="ts">
    import { APP_TITLE } from '../app.info';
    import Loading from '../lib/components/common/ui/Loading.svelte';
    import UserTable from '../lib/components/users/UserTable.svelte';
    import { setUserRole, userList$ } from '../lib/stores/user.store';
    import { currentClientUser$ } from '../lib/stores/app.store';
    import Toolbar from '../lib/components/common/ui/Toolbar.svelte';
    import Breadcrumb from '../lib/components/common/ui/Breadcrumb.svelte';
</script>

<svelte:head>
    <title>{APP_TITLE} | Users</title>
</svelte:head>

<header>
    <Toolbar width="100%">
        <span class="no-wrap">
        
        </span>
        {#snippet title()}
        <span>
            <Breadcrumb
                path="/"
                rootLabel="Users"/>
        </span>
        {/snippet}
    </Toolbar>
</header>

{#if !$currentClientUser$}
    <p>Please log in to manage users.</p>
{:else if !$userList$}
    <Loading title="Loading users" />
{:else}
    <UserTable users={$userList$.users} ownUid={$currentClientUser$.uid} onrolechanged={setUserRole} />
    {#if $userList$.hasMore}
        <p>Only the first {$userList$.users.length} users are shown.</p>
    {/if}
{/if}
