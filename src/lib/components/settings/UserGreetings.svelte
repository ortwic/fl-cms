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
    <Toolbar>
        {#snippet title()}
        <p class="greeting">
            <span class="title no-wrap">
                LighterCMS
                <span class="caption">&gt;</span> 
            </span>
            {#if $accountUser$}
                {#if $accountUser$.photoURL && !imageError}
                    <img
                        class="avatar"
                        src={$accountUser$.photoURL}
                        alt="Avatar"
                        onerror={() => imageError = true}
                    />
                {:else}
                    <i class="bx bx-user-circle bx-sm"></i>
                {/if}
                <span class="no-wrap">Hello {$accountUser$.displayName}!</span>
            {:else}
                {greeting}
            {/if}
        </p>
        {/snippet}
    </Toolbar>
</header>

<style lang="scss">
    img.avatar {
        border-radius: 50%;
        width: 2rem;
        height: 2rem;
    }
 
    .greeting {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: .6rem;
        flex-flow: wrap;
    }

    .title {
        letter-spacing: .2rem;
    }
</style>