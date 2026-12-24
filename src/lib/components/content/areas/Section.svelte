<script lang="ts">
    import type { Snippet } from 'svelte';
    import Expand from '../../common/ui/Expand.svelte';

    /** The frame of a section: title and commands around the content. */
    interface Props {
        open?: boolean;
        title: string;
        commands?: Snippet;
        children: Snippet;
    }

    let { open = true, title, commands, children }: Props = $props();
</script>

<Expand {open}>
    {#snippet header()}
    <span class="x-flex-full">
        <span class="clear small emphasis">{title}</span>
        <div class="commands">
            {@render commands?.()}
        </div>
    </span>
    {/snippet}
    <div class="section">
        {@render children()}
    </div>
</Expand>

<style lang="scss">
    .commands {
        padding-right: .2em;
    }

</style>