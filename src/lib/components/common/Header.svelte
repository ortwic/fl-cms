<script lang="ts">
    import { tick } from "svelte";
    import { currentClientUser$ } from '../../stores/app.store';
    import { session$ } from '../../services/account/session.service';
    import { colorScheme } from '../../stores/media.store';
    import { KEEP_OPEN, NavigationService, pageMenu$, type NavigationItem } from '../../services/navigation.service';

    const RADIUS = 60;
    const CLOSE_DELAY_MS = 400;

    const navigation = $derived(new NavigationService({
        menu: $pageMenu$,
        colorScheme: $colorScheme,
        authentication: $session$,
        isLoggedIn: !!$currentClientUser$,
    }));
    const primary = $derived(navigation.primary);
    const secondary = $derived(navigation.secondary);

    let isOpen = $state(false);
    let hint = $state('');
    let root = $state<HTMLElement>();
    let trigger = $state<HTMLButtonElement>();
    let primaryButton = $state<HTMLButtonElement>();
    let secondaryButtons = $state<HTMLButtonElement[]>([]);
    let activeElement = $state<Element | null>(null);
    // a disabled button gets no pointer events, so its reason is shown right away
    const caption = $derived(hint
        || (!primary.select && primary.label)
        || ($currentClientUser$?.displayName && `Hello ${$currentClientUser$.displayName}!`));
    let closeTimer: ReturnType<typeof setTimeout>;

    function position(index: number) {
        const degrees = secondary.length > 1 ? index * 90 / (secondary.length - 1) : 45;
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

    function select(item: NavigationItem) {
        if (item.select?.() !== KEEP_OPEN) {
            closeMenu();
        }
    }

    async function openByClick(event: MouseEvent) {
        openMenu();
        const isKeyboard = event.detail === 0;
        if (isKeyboard) {
            await tick();
            // a disabled button cannot take the focus
            (primary.select ? primaryButton : secondaryButtons[0])?.focus();
        }
    }

    async function dismiss(event: KeyboardEvent) {
        if (isOpen && event.key === 'Escape') {
            const hadFocus = root?.contains(activeElement);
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
</script>

<svelte:document bind:activeElement />
<svelte:window onkeydown={dismiss} onpointerdown={(event) => closeOnOutside(event.target)} />

<header>
    <nav class:open={isOpen} bind:this={root} onpointerenter={hover} onpointerleave={unhover}
        onfocusout={(event) => closeOnOutside(event.relatedTarget)}>
        <div class="sector"></div>

        <button type="button" class="trigger clear" aria-label="Menu" aria-expanded={isOpen} inert={isOpen}
            bind:this={trigger} onclick={openByClick}>
            <img src="icon.svg" alt="" />
        </button>

        <button type="button" class="primary clear" title={primary.label} aria-label={primary.label}
            disabled={!primary.select} inert={!isOpen} bind:this={primaryButton} onclick={() => select(primary)}>
            <i class="bx {primary.icon}"></i>
        </button>

        <ul inert={!isOpen}>
            {#each secondary as item, index}
                <li style:--index={index} style:--x="{position(index).x}px" style:--y="{position(index).y}px">
                    <button type="button" class="clear" title={item.label} aria-label={item.label}
                        bind:this={secondaryButtons[index]}
                        onclick={() => select(item)}
                        onpointerenter={() => hint = item.label} onpointerleave={() => hint = ''}
                        onfocus={() => hint = item.label} onblur={() => hint = ''}>
                        <i class="bx {item.icon}"></i>
                    </button>
                </li>
            {/each}
        </ul>

        {#if caption}
            <span class="caption">{caption}</span>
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

    .primary:disabled {
        font-size: 1.4rem;
        cursor: default;

        & > i {
            color: var(--color-text-disabled) !important; // overrules the faint global style
        }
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

        .trigger {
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

        .sector, .trigger, .primary {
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
