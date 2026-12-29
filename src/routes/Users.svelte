<script lang="ts">
    import { map, tap } from 'rxjs';
    import { APP_TITLE } from '../app.info';
    import Loading from '../lib/components/common/ui/Loading.svelte';
    import UserTable from '../lib/components/users/UserTable.svelte';
    import { setUserRole, userList$ } from '../lib/stores/user.store';
    import { currentClientUser$ } from '../lib/stores/app.store';
    import Toolbar from '../lib/components/common/ui/Toolbar.svelte';
    import Breadcrumb from '../lib/components/common/ui/Breadcrumb.svelte';

    let isLoading = true;
    const users$ = userList$.pipe(
        tap(list => isLoading = !!list),
        map(list => list?.users ?? [])
    );
</script>

<svelte:head>
    <title>{APP_TITLE} | Users</title>
</svelte:head>

<header>
    <Toolbar width="100%">
        <span class="no-wrap">
            <!-- Buttons for commands go here  -->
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
    <Loading {isLoading} title="Loading users" />
{:else}
    <UserTable {users$} onrolechanged={setUserRole} />
    {#if $userList$.hasMore}
        <p>Only the first {$userList$.users.length} users are shown.</p>
    {/if}
{/if}
