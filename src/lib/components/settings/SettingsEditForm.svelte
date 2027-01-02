<script lang="ts">
    import json from 'json5';
    import { onMount } from 'svelte';
    import { map } from 'rxjs';
    import { querystring } from '@keenmate/svelte-spa-router';
    import { isReloadRequired$ } from '../../stores/app.store';
    import { settingsStore } from '../../stores/settings.store';
    import type { AppConfig } from '../../stores/settings.type';
    import { showError, showInfo } from '../../stores/notification.store';
    import { preventDefault } from "../../utils/event.helper";

    interface Props {
        disabled?: boolean;
    }

    let { disabled = false }: Props = $props();

    const currentFirebaseConfig$ = settingsStore.settings$.pipe(
        map((settings) => settings.firebaseConfigs[settings.selectedProjectId]),
    );
    
    const placeholder = `const firebaseConfig = {
  "apiKey": "AIzaSy...DGo4k",
  "authDomain": "myapp-project-123.firebaseapp.com",
  "databaseURL": "https://myapp-project-123.firebaseio.com",
  "projectId": "myapp-project-123",
  "storageBucket": "myapp-project-123.appspot.com"
  "appId": "1:123456789:web:ec2e...94d0"
};`;

    let textInput = $state('');

    const parsed = $derived(parseConfig(textInput));
    const config = $derived(parsed.config);
    const valid = $derived(!!config && 'apiKey' in config && 'authDomain' in config && 'projectId' in config);

    const settings$ = settingsStore.settings$;
    const isForeign = $derived(!!config?.projectId && !!$settings$.foreignProjectIds?.includes(config.projectId));

    onMount(() => setConfigFromUrl());

    function setConfigFromUrl() {
        if (querystring()) {
            const params = new URLSearchParams(querystring());
            const projectId = params.get('projectId');
            const apiKey = params.get('apiKey');
            const authDomain = params.get('authDomain') ?? `${projectId}.firebaseapp.com`;
            const databaseURL = params.get('databaseURL') ?? undefined;
            const storageBucket = params.get('storageBucket') ?? undefined;
            if (projectId && apiKey) {
                setCurrentConfig({ projectId, apiKey, authDomain, databaseURL, storageBucket });
            }
        }
    }

    function setCurrentConfig(config: AppConfig) {
        textInput = config?.projectId ? json.stringify(config, null, 2) : '';
    }

    function parseConfig(text: string): { config?: AppConfig, failed?: boolean } {
        try {
            const configString = text?.match(/\{.+\}/s)?.at(0);
            return { config: configString ? json.parse<AppConfig>(configString) : undefined };
        } catch {
            return { failed: true };
        }
    }

    function share() {
        if (config?.projectId) {
            const params = new URLSearchParams(Object.entries(config));
            const url = `${window.location.href}?${params}`;
            navigator.clipboard.writeText(url);
            showInfo(`Copied ${params} to clipboard`);
        }
    }

    function save() {
        if (config?.projectId && valid) {
            settingsStore.saveFirebaseConfig(config);
            showInfo(`Firebase config added for ${config.projectId}`);
        }
    }

    function remove() {
        if (config?.projectId) {
            settingsStore.removeFirebaseConfig(config);
            textInput = '';
        }
    }

    // runs before onMount, so that a config from the URL is not overwritten by the stored one
    $effect.pre(() => setCurrentConfig($currentFirebaseConfig$));

    $effect(() => {
        if (parsed.failed) {
            showError('Invalid Firebase config');
        }
    });
</script>

<form class="y-flex">
    <div class="x-flex-full">
        <label for="firebaseConfig">
            Saves <a href="https://firebase.google.com/docs/web/setup" target="_blank">Firebase</a> config by projectId
        </label>
        <span class="x-flex-full">
            <button title="Share" type="button" class="clear" onclick={preventDefault(share)} disabled={!valid || disabled}>
                <i class="bx bx-share-alt"></i>
            </button>
            <button title="Save" type="button" class="clear" onclick={preventDefault(save)}
                disabled={!valid || disabled || isForeign}>
                <i class="bx bx-save"></i>
            </button>
            <button title="Remove" type="button" class="clear" onclick={preventDefault(remove)} disabled={!valid || disabled}>
                <i class="bx bx-trash"></i>
            </button>
        </span>
    </div>
    {#if isForeign}
        <p role="status"><i class="bx bx-lock-alt"></i> Only the owner can change this config.</p>
    {/if}
    <textarea id="firebaseConfig" {disabled} bind:value={textInput} {placeholder} rows="10"></textarea>
    {#if $isReloadRequired$}
        <p class="info" role="status">
            The config has changed, the connection still uses the previous one.
            <button type="button" onclick={() => location.reload()}>Reload page</button>
        </p>
    {/if}
</form>

<style>
    textarea {
        width: calc(100% - 2.4em);
        min-width: 24rem;
        text-wrap: nowrap;
    }

    button {
        padding: .4rem;
    }
</style>
