<script lang="ts">
    import { tick } from "svelte";
    import { location, push } from "@keenmate/svelte-spa-router";
    import { appAdapter$, currentClientUser$ } from '../../stores/app.store';
    import { colorScheme, toggleTheme } from '../../stores/media.store';
    import { showError } from '../../stores/notification.store';
    import { EMULATOR_HOSTNAME } from '../../utils/app.helper';

    const RADIUS = 60;
    const CLOSE_DELAY_MS = 400;

    const segments = $derived(location().split('/').filter(Boolean));
    const section = $derived(segments.at(0));
    const isIndex = $derived(segments.length === 0 || (section === 'page' && segments.length === 1));
    const isSettings = $derived(section === 'settings');
    const isMedia = $derived(section === 'media');
    const isConfigured = $derived(!!$appAdapter$?.validConfig);
    const isLoggedIn = $derived(!!$currentClientUser$);
    const loginLabel = $derived($appAdapter$?.authEmulated ? `Login ${EMULATOR_HOSTNAME}` : 'Login with Google');

    // the primary item is the most likely next step
    const items = $derived([
        {
            label: $colorScheme === 'light' ? 'Dark theme' : 'Light theme',
            icon: $colorScheme === 'light' ? 'bx-moon' : 'bx-sun',
            isVisible: true,
            isPrimary: false,
            select: toggleTheme,
        },
        {
            label: 'Settings',
            icon: 'bx-cog',
            isVisible: !isSettings,
            isPrimary: !isConfigured || (isLoggedIn && isIndex),
            select: () => open('/settings'),
        },
        {
            label: 'Media',
            icon: 'bx-folder-open',
            isVisible: isConfigured && !isMedia,
            isPrimary: false,
            select: () => open('/media'),
        },
        {
            label: 'Index',
            icon: 'bxs-grid',
            isVisible: isConfigured && !isIndex && !isSettings,
            isPrimary: isLoggedIn,
            select: () => open('/'),
        },
        {
            label: 'Back',
            icon: 'bx-arrow-back',
            isVisible: isConfigured && isSettings,
            isPrimary: isLoggedIn,
            select: goBack,
        },
        {
            label: loginLabel,
            icon: 'bx-log-in',
            isVisible: isConfigured && !isLoggedIn,
            isPrimary: true,
            select: () => run($appAdapter$.signIn()),
        },
        {
            label: 'Logout',
            icon: 'bx-log-out',
            isVisible: isLoggedIn,
            isPrimary: false,
            select: () => run($appAdapter$.signOut()),
        },
    ].filter(item => item.isVisible));
    const primary = $derived(items.find(item => item.isPrimary));
    const ring = $derived(items.filter(item => item !== primary));

    let isOpen = $state(false);
    let hint = $state('');
    let root = $state<HTMLElement>();
    let trigger = $state<HTMLButtonElement>();
    let closeTimer: ReturnType<typeof setTimeout>;

    function position(index: number) {
        const degrees = ring.length > 1 ? index * 90 / (ring.length - 1) : 45;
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
            {#each ring as item, index}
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
