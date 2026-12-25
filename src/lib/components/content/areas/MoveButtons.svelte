<script lang="ts">
    interface Props {
        disabled?: boolean;
        /** `-1` moves up, `1` moves down. */
        onmove: (offset: -1 | 1) => void;
    }

    let { disabled = false, onmove }: Props = $props();
</script>

<button class="icon clear" {disabled} title="Move up" onclick={() => onmove(-1)}>
    <i class="bx bx-up-arrow"></i>
</button>
<button class="icon clear" {disabled} title="Move down" onclick={() => onmove(1)}>
    <i class="bx bx-down-arrow"></i>
</button>
