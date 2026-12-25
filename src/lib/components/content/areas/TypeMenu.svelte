<script lang="ts">
    import PopupMenu from '../../common/ui/PopupMenu.svelte';

    interface Props {
        types: string[];
        disabled?: boolean;
        title?: string;
        onselect: (type: string) => void;
    }

    let { types, disabled = false, title, onselect }: Props = $props();

    let menu = $state<PopupMenu>();

    export function show(event: MouseEvent) {
        menu?.showPopupMenu(event);
    }
</script>

<PopupMenu bind:this={menu}>
    <div class="small popup-menu y-flex" {title}>
        <div class="center emphasis" style="margin:.4em .8em">&mdash; Add &mdash;</div>
        {#each types as type}
            <button class="btn" {disabled} onclick={() => onselect(type)}>
                <span class="emphasis"> {type}</span>
            </button>
        {/each}
    </div>
</PopupMenu>
