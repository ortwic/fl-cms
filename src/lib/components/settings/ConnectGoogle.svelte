<script lang="ts">
    import { FirebaseError } from 'firebase/app';
    import Modal from '../common/ui/Modal.svelte';
    import { googleAccountService } from '../../services/account/google-account.service';
    import { accountUser$ } from '../../services/account/lightercms-account.service';
    import { settingsSource$ } from '../../services/account/lightercms-settings.service';
    import { showError, showInfo } from '../../stores/notification.store';
    import { settingsStore } from '../../stores/settings.store';
    import Toolbar from '../common/ui/Toolbar.svelte';

    interface Props {
        disabled?: boolean;
    }

    let { disabled = false }: Props = $props();

    const { projects$ } = googleAccountService;
    const { settings$ } = settingsStore;

    let isOpen = $state(false);
    let isAdding = $state(false);
    let imageError = $state(false);
    let selectedProjectIds = $state<string[]>([]);

    // the user closed the Google window or opened a new one, this is no failure
    const CANCELLED_LOGIN_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

    async function run(action: () => Promise<void>, failureMessage: string) {
        try {
            await action();
        } catch (error) {
            if (!(error instanceof FirebaseError && CANCELLED_LOGIN_CODES.includes(error.code))) {
                const reason = error instanceof Error ? error.message : String(error);
                showError(`${failureMessage}: ${reason}`, 10);
            }
        }
    }

    function openProjectSelection() {
        return run(async () => {
            const projects = await googleAccountService.connect();
            if (projects.length > 0) {
                selectedProjectIds = [];
                isOpen = true;
            } else {
                showInfo('This Google account has no Firebase projects');
            }
        }, 'Could not connect with Google');
    }

    function addSelectedProjects() {
        isOpen = false;
        return run(async () => {
            isAdding = true;
            const failures = await googleAccountService.addProjects(selectedProjectIds).finally(() => isAdding = false);
            failures.forEach(({ projectId, reason }) => showError(`Could not add ${projectId}: ${reason}`, 10));
        }, 'Could not add the projects');
    }

    function signOut() {
        return run(() => googleAccountService.signOut(), 'Could not sign out');
    }

    function toggleProject(projectId: string) {
        selectedProjectIds = selectedProjectIds.includes(projectId)
            ? selectedProjectIds.filter((selected) => selected !== projectId)
            : [...selectedProjectIds, projectId];
    }
</script>

<div class="account">
    {#if $accountUser$}
    <Toolbar>
        <button title="Sign out" type="button" class="clear" onclick={signOut}>
            <i class="bx bx-log-out"></i> Sign out
        </button>
        {#snippet title()}
        <p class="x-flex x-flex-full" title={$accountUser$.email}>
            {#if $accountUser$.photoURL && !imageError}
                <img
                    class="avatar"
                    src={$accountUser$.photoURL}
                    alt="Avatar"
                    onerror={() => imageError = true}
                />
            {:else}
                <i class="bx bx-user-circle bx-lg"></i>
            {/if}
            Hello {$accountUser$.displayName}!
        </p>
        {/snippet}
    </Toolbar>
    {/if}
    {#if $settingsSource$ === 'local'}
        <p class="info">
            You are not signed in: your projects are stored in this browser only.
            Connect with Google to keep them in your account.
        </p>
    {:else if $settingsSource$ === 'unreachable'}
        <p class="info" role="status">
            Your account cannot be reached: changes are stored in this browser only.
        </p>
    {/if}
    <p class="x-flex x-flex-full">
        <button type="button" onclick={openProjectSelection} disabled={disabled || isAdding}>
            <i class="bx bxl-google"></i> {$settingsSource$ === 'cloud' ? 'Add Google projects' : 'Connect with Google'}
        </button>
        {#if isAdding}
            <span role="status"><i class="bx bx-loader bx-spin"></i> Applying settings ...</span>
        {/if}
    </p>
</div>

<Modal open={isOpen} width="min(48rem, calc(100% - 2rem))" onclose={() => isOpen = false}>
    <Toolbar>Select your projects</Toolbar>
    <ul class="card-grid">
        {#each $projects$ as { projectId, displayName } (projectId)}
            {@const isSelected = selectedProjectIds.includes(projectId)}
            <li>
                <button type="button" class="card" class:selected={isSelected} aria-pressed={isSelected}
                    onclick={() => toggleProject(projectId)}>
                    <span class="card-preview">
                        <i class="bx bxl-firebase bx-lg"></i>
                        <i class="check bx {isSelected ? 'bxs-check-circle' : 'bx-circle'}"></i>
                    </span>
                    <span class="card-footer">
                        <strong title={displayName}>{displayName ?? projectId}</strong>
                        <small title={projectId}>{projectId}</small>
                        {#if projectId in $settings$.firebaseConfigs}
                            <small class="added"><i class="bx bx-check"></i> Already added</small>
                        {/if}
                    </span>
                </button>
            </li>
        {/each}
    </ul>
    <div class="actions">
        <button type="button" onclick={addSelectedProjects} disabled={selectedProjectIds.length === 0}>
            <i class="bx bx-plus"></i> Add {selectedProjectIds.length || ''}
        </button>
    </div>
</Modal>

<style lang="scss">
    img.avatar {
        border-radius: 50%;
        width: 2rem;
        height: 2rem;
    }

    .card-grid {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
        gap: 0.75rem;
    }

    .card {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        padding: 0;
        overflow: hidden;
        text-align: left;
        cursor: pointer;
        border: 1px solid var(--color-bg-0);
        border-radius: 6px;
        background-color: var(--color-bg-1);
        transition: box-shadow 0.15s ease;

        &:hover {
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
        }

        &.selected {
            border-color: var(--color-theme-2);
            box-shadow: 0 0 0 2px var(--color-theme-2);
        }
    }

    .card-preview {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 6rem;

        .check {
            position: absolute;
            top: 0.4rem;
            right: 0.4rem;
            font-size: 1.4rem;
        }
    }

    .card-footer {
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: 100%;
        padding: 0.4rem 0.6rem;
        border-top: 1px solid var(--color-bg-0);

        strong,
        small {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 1rem;
        margin-top: 1rem;
    }
</style>
