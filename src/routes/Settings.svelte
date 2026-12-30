<script lang="ts">
    import { onMount } from 'svelte';
    import { setPageMenu } from '../lib/services/navigation.service';
    import { APP_FUNDING, APP_TITLE } from '../app.info';
    import Expand from '../lib/components/common/ui/Expand.svelte';
    import { settingsSource$ } from '../lib/services/account/account-settings.service';
    import { settingsStore } from '../lib/stores/settings.store';
    import TermsOfUseDialog from '../lib/components/common/TermsOfUseDialog.svelte'; 
    import SelectProject from '../lib/components/settings/SelectProject.svelte';
    import SettingsEditForm from '../lib/components/settings/SettingsEditForm.svelte';
    import UserGreetings from '../lib/components/settings/UserGreetings.svelte';
    
    // signed in users have accepted the terms before, also on a new device
    let disabled = $state(!settingsStore.anySettings() && $settingsSource$ === 'local');

    onMount(() => setPageMenu({ primary: 'back', secondary: ['media'] }));
</script>

<svelte:head>
    <title>{APP_TITLE} | Settings</title>
</svelte:head>

<UserGreetings />

<section class="text-column">
    <Expand>
        {#snippet header()}
        <span class="x-flex-full emphasis">
            <h3>Project Settings</h3>
        </span>
        {/snippet}
        <div class="content">
            <SelectProject width="100%" {disabled} />
            {#if $settingsSource$ === 'local'}
                <p class="info">
                    <i class="bx bx-info-circle"></i>
                    You are not signed in: your projects are stored in this browser only.<br>
                    Connect with Firebase to manage them in your account.
                </p>
            {:else if $settingsSource$ === 'unreachable'}
                <p class="info" role="status">
                    <i class="bx bx-info-circle"></i>
                    Your account cannot be reached: changes are stored in this browser only.
                </p>
            {/if}
        </div>
    </Expand>
    <p>
        <Expand open={$settingsSource$ === 'local'}>
            {#snippet header()}<span class="x-flex-full emphasis">
                <h3>Manual configuration</h3>
            </span>{/snippet}
            <div class="content">
                <SettingsEditForm {disabled} />
            </div>
        </Expand>
    </p>
    <p>
        <Expand open={false}>
            {#snippet header()}<span class="x-flex-full emphasis">
                <h3>About</h3>
            </span>{/snippet}
            <div class="content">
                <p>
                    <img src="icon.svg" alt="logo" style:width="16px"> {APP_TITLE} is designed as a lightweight and simplified alternative inspired by 
                    <a href="https://app.firecms.co" target="_blank" rel="noopener noreferrer">FireCMS</a>, 
                    while still relying on its familiar data models. The focus lies on offering a 
                    streamlined experience with an interface that stays out of the user’s way and keeps 
                    everyday tasks quick and approachable.
                </p>
                <h3>Key Features</h3>
                <ul>
                    <li>
                        <p>A clean and simplified UI</p>
                    </li>
                    <li>
                        <p>Sign in with Google and pick your Firebase projects</p>
                        <ul>
                            <li>Your project settings follow you to every device</li>
                            <li>No user limits</li>
                        </ul>
                    </li>
                    <li>
                        <p>Easy handling of subcollections</p>
                        <ul>
                            <li>Writing a path like <code>foo/bar/baz</code> automatically generates the entire nested structure</li>
                        </ul>
                    </li>
                    <li>
                        <p>A straightforward editing experience</p>
                        <ul>
                            <li>Full-width content editing</li>
                            <li>Easy section reordering</li>
                            <li>Markdown powered by <a href="https://bytemd.js.org/" target="_blank" rel="noopener noreferrer">ByteMD</a></li>
                        </ul>
                    </li>
                    <li>
                        <p>Storage management for images included</p>
                    </li>
                </ul>
                <p>
                    <img src="icon.svg" alt="logo" style:width="16px"> {APP_TITLE} aims to provide a smooth workflow for anyone who prefers clarity over 
                    complexity while still enjoying the flexibility of a Firebase-based setup.
                </p>
            </div>
        </Expand>
    </p>
    <p>
        <Expand>
            {#snippet header()}<span class="x-flex-full emphasis">
                <h3>Your Support</h3>
            </span>{/snippet}
            <div class="content" style="display: grid; grid-template-columns: 1fr auto; gap: 1em">
                <span>
                    <p>
                        <img src="icon.svg" alt="logo" style:width="16px"> {APP_TITLE} is offered for free, with no subscriptions or premium tiers. Development 
                        and maintenance are carried out independently, and contributions are welcomed 
                        to support ongoing improvements.
                    </p>
                    <p>
                        Donations can be made through <strong>Liberapay</strong>, a platform chosen 
                        for its fair conditions and community-friendly approach.
                    </p>
                    <p class="center">
                        <a class="emphasis highlight" role="button" target="_blank" href={APP_FUNDING}>
                            <span>
                                <img class="logo" src="/images/liberapay.svg" alt="Donate with Liberapay" width="16" /> Donate
                            </span>
                        </a>
                    </p>
                    <p>
                        Any contribution helps — whether it goes toward something to eat 
                        (developers are known to survive on remarkably questionable snack choices) 
                        or toward a hot beverage ☕ and 🍪🍪🍪.</p>
                    <p>
                        Thank you for supporting the project and helping it grow.
                    </p>
                </span>
                <span>
                    <img src="/images/support-this-project.png" alt="Support this project" />
                    <br/>
                    <div class="image-caption center w-100">Source: AI Slop</div>
                </span>
            </div>
        </Expand>
    </p>
</section>

<TermsOfUseDialog open={disabled} onaccept={() => disabled = false} />

<style lang="scss">
    h3 {
        margin: .2em 0;
    }

    section {
        padding: 1em;
    }

    p {
        hyphens: auto;
    }

    .content{
        padding: 1em;
        border: 1px solid var(--color-bg-0);

    }
</style>
