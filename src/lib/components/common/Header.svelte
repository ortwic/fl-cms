<script lang="ts">
    import { tick } from "svelte";
    import { location, push } from "@keenmate/svelte-spa-router";
    import { appAdapter$, currentClientUser$ } from '../../stores/app.store';
    import { colorScheme, toggleTheme } from '../../stores/media.store';
    import { showError } from '../../stores/notification.store';
    import { EMULATOR_HOSTNAME } from '../../utils/app.helper';

    const RADIUS = 60;
    const CLOSE_DELAY_MS = 400;

    const pathStartsWith = $derived(location().split('/').filter(Boolean).at(0));
    const isConfigured = $derived(!!$appAdapter$?.validConfig);
    const loginLabel = $derived($appAdapter$?.authEmulated ? `Login ${EMULATOR_HOSTNAME}` : 'Login with Google');

    const isLoggedIn = $derived(!!$currentClientUser$);
    const isIndex = $derived(location() === '/' || location() === '/page');
    const isSettings = $derived(pathStartsWith === 'settings');
    const isMedia = $derived(pathStartsWith === 'media');

    const theme = $derived({
        label: $colorScheme === 'light' ? 'Dark theme' : 'Light theme',
        icon: $colorScheme === 'light' ? 'bx-moon' : 'bx-sun',
        select: toggleTheme,
    });
    const settings = $derived(isSettings
        ? undefined
        : { label: 'Settings', icon: 'bx-cog', select: () => open('/settings') });
    const media = $derived(isConfigured && !isMedia
        ? { label: 'Media', icon: 'bx-folder-open', select: () => open('/media') }
        : undefined);
    const index = $derived(isConfigured && !isIndex && !isSettings
        ? { label: 'Index', icon: 'bxs-grid', select: () => open('/') }
        : undefined);
    const back = $derived(isConfigured && isSettings
        ? { label: 'Back', icon: 'bx-arrow-back', select: goBack }
        : undefined);
    const account = $derived.by(() => {
        if (isLoggedIn) {
            return { label: 'Logout', icon: 'bx-log-out', select: () => run($appAdapter$.signOut()) };
        } else if (isConfigured) {
            return { label: loginLabel, icon: 'bx-log-in', select: () => run($appAdapter$.signIn()) };
        }
    });

    // the most likely next step: set up the project, log in, return or switch between index and settings
    const primary = $derived.by(() => {
        if (!isConfigured) {
            return settings;
        } else if (!isLoggedIn) {
            return account;
        } else {
            return back ?? index ?? settings;
        }
    });
    const items = $derived([theme, settings, media, index, back, account]
        .filter(action => action !== undefined)
        .filter(action => action !== primary));

    let isOpen = $state(false);
    let hint = $state('');
    let root = $state<HTMLElement>();
    let trigger = $state<HTMLButtonElement>();
    let closeTimer: ReturnType<typeof setTimeout>;

    function position(index: number) {
        const degrees = items.length > 1 ? index * 90 / (items.length - 1) : 45;
        const angle = degrees * Math.PI / 180;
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
            root?.querySelector<HTMLElement>('.primary')?.focus();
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

    function goBack() {
        closeMenu();
        if (history.length > 1) {
            history.back();
        } else {
            push('/');
        }
    }
</script>

<svelte:window onkeydown={dismiss} onpointerdown={(event) => closeOnOutside(event.target)} />

<header>
    <nav class:open={isOpen} bind:this={root} onpointerenter={hover} onpointerleave={unhover}
        onfocusout={(event) => closeOnOutside(event.relatedTarget)}>
        <div class="sector"></div>

        <button type="button" class="trigger clear" class:replaced={primary} aria-label="Menu" aria-expanded={isOpen} inert={isOpen}
            bind:this={trigger} onclick={openByClick}>
            <img src="icon.svg" alt="" />
        </button>

        {#if primary}
            <button type="button" class="primary clear" title={primary.label} aria-label={primary.label}
                inert={!isOpen} onclick={primary.select}>
                <i class="bx {primary.icon}"></i>
            </button>
        {/if}

        <ul inert={!isOpen}>
            {#each items as item, index}
                <li style:--index={index} style:--x="{position(index).x}px" style:--y="{position(index).y}px">
                    <button type="button" class="clear" title={item.label} aria-label={item.label}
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

    button {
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

    .primary:hover {
        font-size: 1.7rem;
    }

    .primary {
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

    .sector, .trigger, .primary, li, .caption {
        transition: transform var(--duration) ease-out, opacity var(--duration) ease-out;
    }

    .open {
        .sector {
            transform: scale(1);
            opacity: 1;
            pointer-events: auto;
        }

        .trigger.replaced {
            transform: rotate(90deg) scale(.4);
            opacity: 0;
            pointer-events: none;
        }

        .primary {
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
        .sector, .trigger, .primary, li {
            transition: opacity var(--duration);
        }

        .sector, .trigger.replaced, .primary {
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
