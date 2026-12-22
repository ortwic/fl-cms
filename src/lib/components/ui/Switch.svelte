<script lang="ts">
    import type { Snippet } from 'svelte';

    interface Props {
        /** `undefined` is the third state: not set, the default applies. */
        value?: boolean;
        /** The states in the order a click steps through them, two for a plain toggle: `[false, true]`. */
        options?: Array<boolean | undefined>;
        title?: string;
        disabled?: boolean;
        onchanged?: (value: boolean | undefined) => void;
        children?: Snippet;
    }

    let { value, options = [undefined, true, false], title = '', disabled = false, onchanged, children }: Props = $props();

    // like a checkbox with three states: checked, empty, and a dash for not set
    const icons = new Map([
        [true, 'bx-checkbox-checked'],
        [false, 'bx-checkbox'],
        [undefined, 'bx-checkbox-minus'],
    ]);

    function toggle() {
        const next = options[(options.indexOf(value) + 1) % options.length];
        onchanged?.(next);
    }
</script>

<button type="button" role="checkbox" class="clear switch" {title} {disabled}
    aria-checked={value === undefined ? 'mixed' : value}
    onclick={toggle}>
    <i class="bx {icons.get(value)}" class:on={value === true}></i>
    {@render children?.()}
</button>

<style>
    .switch {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.2rem;
        cursor: pointer;
    }

    .on {
        color: var(--color-theme-2);
    }
</style>
