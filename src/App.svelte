<script lang="ts">
    import { t } from 'svelte-i18n';
    import { onMount } from 'svelte';
    import { filter, firstValueFrom } from 'rxjs';
    import { Router, push } from '@keenmate/svelte-spa-router';
    import { APP_AUTHOR, APP_DESCRIPTION, APP_ISSUES, APP_KEYWORDS, APP_LICENSE, APP_TITLE, APP_URL, APP_VERSION } from './app.info';
    import { startSessionRestore } from './lib/stores/app.store';
    import { settingsStore } from './lib/stores/settings.store';
    import { settingsSource$, startSettingsSync } from './lib/services/account/account-settings.service';
    import Loading from './lib/components/common/ui/Loading.svelte';
    import Header from './lib/components/common/Header.svelte';
    import Snackbar from './lib/components/common/Snackbar.svelte';
    import { routes } from './routes.setup';
    import { googleAccountService } from './lib/services/account/google-account.service';

    const { loading$ } = googleAccountService;

    // ensure settings are loaded on client side only
    onMount(() => {
        const subscriptions = [startSettingsSync(), startSessionRestore()];
        firstValueFrom(settingsSource$.pipe(filter((source) => source !== 'loading'))).then(() => {
            if (!settingsStore.load().selectedProjectId) {
                push('/settings');
            }
        });

        return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
    });
</script>

<svelte:head>
    <meta name="description" content={APP_DESCRIPTION} />
    <meta name="keywords" content={APP_KEYWORDS} />
</svelte:head>

<Header />

<main>
    <!-- the pages need the settings, which are known once the sign in is restored -->
    {#if $settingsSource$ === 'loading'}
        <Loading title="settings" />
    {:else}
        <Router {routes} />
    {/if}
    <Loading title="account" isLoading={$loading$} overlay />
</main>

<footer>
    <div class="image-caption" style="text-align: right;">
        &copy;
        <a href={APP_URL} target="_blank">{APP_TITLE} v{APP_VERSION}</a>
        by {APP_AUTHOR}
        &mdash; {APP_LICENSE}
        &mdash; <a href={APP_ISSUES} target="_blank">Report issues</a>
    </div>
</footer>
<Snackbar />

<style>
    main {
        flex: 1;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
    }

    footer {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 12px;
    }

    @media (min-width: 480px) {
        footer {
            padding: 12px 0;
        }
    }
</style>
