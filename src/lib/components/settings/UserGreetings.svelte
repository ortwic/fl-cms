<script lang="ts">
    import { accountUser$ } from '../../services/account/account.service';
    import Toolbar from '../common/ui/Toolbar.svelte';

    const greetings = [
        'All set?',
        'Back at it?',
        'Back to building?',
        'Good to see you!',
        'Good things start here.',
        'Great to see you!',
        'Hi there!',
        'Howdy!',
        'Let’s get started!',
        'Let’s get things done.',
        'Let’s pick up where you left off.',
        'Make yourself at home.',
        'Nice to have you back!',
        'Ready when you are.',
        'Ready to roll?',
        'Welcome back!',
        'What are we working on today?',
        'Your projects await.'
    ];
    const greeting = greetings[Math.floor(Math.random() * greetings.length)];

    let imageError = $state(false);
</script>

<header>
    {#if $accountUser$}
    <Toolbar>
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
    {:else}
    <Toolbar>
        {#snippet title()}
        <p class="x-flex x-flex-full">
            <i class="bx bx-info-circle"></i>
            {greeting}
        </p>
        {/snippet}
    </Toolbar>
    {/if}
</header>

<style lang="scss">
    img.avatar {
        border-radius: 50%;
        width: 2rem;
        height: 2rem;
    }
</style>