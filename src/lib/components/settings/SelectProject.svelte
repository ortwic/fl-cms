<script lang="ts">
    import { settingsSource$ } from '../../services/account/account-settings.service';
    import { googleAccountService, safeExec } from '../../services/account/google-account.service';
    import { settingsStore } from '../../stores/settings.store';
    import SettingsImport from './SettingsImport.svelte';

    const { settings$ } = settingsStore;

    interface Props {
        disabled?: boolean;
        width?: string;
    }

    let { disabled = false, width = '6rem' }: Props = $props();

    function selectProject(ev: Event) {
        const target = ev.target as HTMLSelectElement;
        settingsStore.saveSelectedProjectId(target.value);
        // with an account, started here because a popup needs the click of the user
        if ($settingsSource$ === 'cloud') {
            void safeExec(
                async () => void await googleAccountService.signInToProject(),
                'Could not sign in to the project'
            );
        }
    }
</script>

<div class="select">
    <select style:width={width} {disabled} name="config" 
        value={$settings$.selectedProjectId} onchange={selectProject}>
        <option value=""></option>
        {#each Object.entries($settings$.firebaseConfigs) as [value, config]}
            <option {value}>{value} {$settingsSource$ === 'local' ? '(local)' : ''}</option>
        {/each}
        {#each $settings$.deletedProjectIds ?? [] as value}
            <option {value} disabled>{value} (deleted by the owner)</option>
        {/each}
    </select>
    <!-- without the settings of the account, imported projects would stay in this browser -->
    <SettingsImport disabled={disabled || $settingsSource$ !== 'cloud'} caption="Import settings" />
</div>

<style lang="scss">
    .select {
        display: flex;
        justify-content: flex-start;
        align-items: center;
        gap: 1rem;

        select,
        option {
            padding: 0.2rem;
        }
    }
</style>
