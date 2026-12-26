<script lang="ts">
    import type { Snippet } from 'svelte';
    import Expand from '../../common/ui/Expand.svelte';

    /** The frame of a block: title and commands around the content. */
    interface Props {
        open?: boolean;
        title: string;
        commands?: Snippet;
        children: Snippet;
        preview?: string;
    }

    let { open = true, title, commands, children, preview }: Props = $props();
</script>

<Expand {open} {preview}>
    {#snippet header()}
    <span class="x-flex-full">
        <span class="clear small emphasis">{title}</span>
        <div class="commands">
            {@render commands?.()}
        </div>
    </span>
    {/snippet}
    <div class="block">
        {@render children()}
    </div>
</Expand>

<style lang="scss">
    .commands {
        padding-right: .2em;
    }

</style>