<script lang="ts">
    import { tick } from "svelte";
    import { link, location, push, querystring } from "@keenmate/svelte-spa-router";
    import { appAdapter$, currentClientUser$ } from '../../stores/app.store';
    import { colorScheme, toggleTheme } from '../../stores/media.store';
    import { showError } from '../../stores/notification.store';
    import { settingsStore } from '../../stores/settings.store';
    import { EMULATOR_HOSTNAME } from '../../utils/app.helper';

    const RADIUS = 60;
    const CLOSE_DELAY_MS = 400;

    const { settings$ } = settingsStore;

    const pathStartsWith = $derived(location().split('/').filter(Boolean).at(0));
    const isConfigured = $derived(!!$appAdapter$?.validConfig);
    const loginLabel = $derived($appAdapter$?.authEmulated ? `Login ${EMULATOR_HOSTNAME}` : 'Login with Google');

    const account = $derived($currentClientUser$
        ? { label: 'Logout', icon: 'bx-log-out', isDisabled: false, select: () => run($appAdapter$.signOut()) }
        : { label: loginLabel, icon: 'bx-log-in', isDisabled: !isConfigured, select: () => run($appAdapter$.signIn()) });

    const items = $derived([
        {
            label: $colorScheme === 'light' ? 'Dark theme' : 'Light theme',
            icon: $colorScheme === 'light' ? 'bx-moon' : 'bx-sun',
            isDisabled: false,
            select: toggleTheme,
        },
        { label: 'Settings', icon: 'bx-cog', isDisabled: !isConfigured, select: () => open(`/settings?return=${location()}`) },
        { label: 'Media', icon: 'bx-folder-open', isDisabled: !isConfigured, select: () => open('/media') },
        account,
    ]);

    let isOpen = $state(false);
    let hint = $state('');
    let root = $state<HTMLElement>();
    let trigger = $state<HTMLButtonElement>();
    let closeTimer: ReturnType<typeof setTimeout>;

    function position(index: number) {
        const angle = (index * 90 / (items.length - 1)) * Math.PI / 180;
        return { x: RADIUS * Math.cos(angle), y: RADIUS * Math.sin(angle) };
    }

    function openMenu() {
        clearTimeout(closeTimer);
        isOpen = true;
    }

    function closeMenu() {
        clearTimeout(closeTimer);
        isOpen = false;
        hint = '';
    }

    async function openByClick(event: MouseEvent) {
        openMenu();
        const isKeyboard = event.detail === 0;
        if (isKeyboard) {
            await tick();
            root?.querySelector<HTMLElement>('.index')?.focus();
        }
    }

    async function dismiss(event: KeyboardEvent) {
        if (isOpen && event.key === 'Escape') {
            const hadFocus = root?.contains(document.activeElement);
            closeMenu();
            if (hadFocus) {
                await tick();
                trigger?.focus();
            }
        }
    }

    function closeOnOutside(target: EventTarget | null) {
        if (isOpen && target instanceof Node && !root?.contains(target)) {
            closeMenu();
        }
    }

    function hover(event: PointerEvent) {
        if (event.pointerType === 'mouse') {
            openMenu();
        }
    }

    function unhover(event: PointerEvent) {
        if (event.pointerType === 'mouse') {
            closeTimer = setTimeout(closeMenu, CLOSE_DELAY_MS);
        }
    }

    function open(path: string) {
        closeMenu();
        push(path);
    }

    async function run(authentication: Promise<void>) {
        closeMenu();
        try {
            await authentication;
        } catch (error) {
            showError(`${error}`);
        }
    }

    function returnBack() {
        // TODO should be logic from Settings component
        if (history.length) {
            history.back();
        } else {
            // Clearify: Is a returnUrl really needed at this point?
            const url = querystring()?.split('return=')[1] ?? '/';
            push(url);
        }
    }
</script>

<svelte:window onkeydown={dismiss} onpointerdown={(event) => closeOnOutside(event.target)} />

<header>
    {#if pathStartsWith !== 'settings'}
        <nav class:open={isOpen} bind:this={root} onpointerenter={hover} onpointerleave={unhover}
            onfocusout={(event) => closeOnOutside(event.relatedTarget)}>
            <div class="sector"></div>

            <button type="button" class="trigger clear" aria-label="Menu" aria-expanded={isOpen} inert={isOpen}
                bind:this={trigger} onclick={openByClick}>
                <img src="icon.svg" alt="" />
            </button>

            <a class="index" use:link href="/" title="Index" aria-label="Index"
                inert={!isOpen}>
                <i class="bx bxs-grid"></i>
            </a>

            <ul inert={!isOpen}>
                {#each items as item, index}
                    <li style:--index={index} style:--x="{position(index).x}px" style:--y="{position(index).y}px">
                        <button type="button" class="clear" title={item.label} aria-label={item.label} disabled={item.isDisabled}
                            onclick={item.select}
                            onpointerenter={() => hint = item.label} onpointerleave={() => hint = ''}
                            onfocus={() => hint = item.label} onblur={() => hint = ''}>
                            <i class="bx {item.icon}"></i>
                        </button>
                    </li>
                {/each}
            </ul>

            {#if hint || $currentClientUser$?.displayName}
                <span class="caption">{hint || `Hello ${$currentClientUser$?.displayName}!`}</span>
            {/if}
        </nav>
    {:else if $settings$.selectedProjectId}
        <nav>
            <button type="button" class="clear" title="Back" aria-label="Back" onclick={returnBack}>
                <i class="bx bx-arrow-back"></i>
            </button>
        </nav>
    {/if}
</header>

<style lang="scss">
    header {
        position: fixed;
        z-index: 100;
        right: 0;
        top: 0;
    }

    nav {
        --size: 48px;
        --sector-radius: 96px;
        --duration: 180ms;
        position: relative;
        width: var(--size);
        height: var(--size);
    }

    a, button {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: var(--size);
        height: var(--size);
        padding: 0;
        margin: 0;
        font-size: 1rem;
        text-decoration: none;
        cursor: pointer;

        &:disabled {
            color: var(--color-text-disabled);
        }
    }

    a:hover {
        font-size: 1.7rem;
    }
    
    button:hover {
        font-size: 1.6rem;
    }

    .sector {
        position: absolute;
        top: 0;
        right: 0;
        transform-origin: top right;
        transform: scale(0);
        opacity: 0;
        pointer-events: none;
    }

    .trigger {
        position: absolute;
        top: 0;
        right: 0;

        & > img {
            width: 32px;
            height: 32px;
            border-radius: 50%;

            &:hover {
                border: 1px solid var(--color-theme-2);
            }
        }
    }

    .index {
        position: absolute;
        top: .4rem;
        right: .4rem;
        z-index: 1; // the items start below it and must not catch its click
        font-size: 1.4rem;
        opacity: 0;
        pointer-events: none;
    }

    ul {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        position: absolute;
        top: 0;
        right: 0;
        opacity: 0;
        pointer-events: none;
    }

    .caption {
        position: absolute;
        top: calc(var(--sector-radius) + .4em);
        right: .4em;
        padding: .1em .6em;
        border-radius: .4em;
        background: var(--color-bg-1);
        font-size: .85rem;
        white-space: nowrap;
        opacity: 0;
        pointer-events: none;
    }

    .sector, .trigger, .index, li, .caption {
        transition: transform var(--duration) ease-out, opacity var(--duration) ease-out;
    }

    .open {
        .sector {
            transform: scale(1);
            opacity: 1;
            pointer-events: auto;
        }

        .trigger {
            transform: rotate(90deg) scale(.4);
            opacity: 0;
            pointer-events: none;
        }

        .index {
            transform: none;
            opacity: 1;
            pointer-events: auto;
        }

        li {
            transform: translate(calc(-1 * var(--x)), var(--y));
            transition-delay: calc(var(--index) * 35ms);
            opacity: 1;
            pointer-events: auto;
        }

        .caption {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .sector, .trigger, .index, li {
            transition: opacity var(--duration);
        }

        .sector, .trigger, .index {
            transform: none;
        }

        li {
            transform: translate(calc(-1 * var(--x)), var(--y));
        }

        .open li {
            transition-delay: 0s;
        }
    }
</style>
