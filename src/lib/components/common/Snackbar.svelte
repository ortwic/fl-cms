<script lang="ts">
    import type { Snippet } from 'svelte';
    import { fade } from 'svelte/transition';
    import { messageStack } from '../../stores/notification.store';

    interface Props {
        message?: Snippet;
    }

    let { message }: Props = $props();

    const { messages$ } = messageStack;
</script>


<section>
    {#each $messages$ as item (item)}
        <div class="message {item.type}" role={item.type === 'pending' ? 'status' : undefined}
            in:fade={{ duration: 200 }} out:fade={{ duration: 200 }}>
            {#if item.type === 'pending'}
                <i class="bx bx-loader bx-spin"></i>
            {/if}
            {item.message}
            {@render message?.()}
        </div>
    {/each}
</section>

<style lang="scss">
    section {
        position: fixed;
        z-index: 2e3;
        left: 0;
        bottom: 0;
        width: 100%;
    }

    .message {
        padding: 16px;
        text-align: center;
        opacity: 0.8;
        border-top: 1px solid gray;
        transition: all .25s ease-in-out;
    }

    .message:hover {
        opacity: 1;
    }

    .message.info {
        background-color: var(--color-bg-1);
    }

    .message.warn {
        color: white;
        background-color: var(--color-theme-2);
    }

    .message.error {
        color: white;
        background-color: firebrick;
    }

    .message.pending {
        position: relative;
        overflow: hidden;
        background-color: var(--color-bg-0);

        &::after {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(
                135deg,
                transparent 35%,
                rgba(255, 255, 255, 0.18) 50%,
                transparent 65%
            );
            transform: translateX(-100%);
            animation: shimmer 2.5s ease-in-out infinite;
            pointer-events: none;
        }
    }

    @keyframes shimmer {
        0% {
            transform: translateX(-100%);
        }
        25% {
            transform: translateX(100%);
        }
        100% {
            transform: translateX(100%);
        }
    }
</style>
