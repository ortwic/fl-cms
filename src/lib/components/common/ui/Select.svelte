<script lang="ts">
    import type { EnumValues } from "../../../packages/firecms_core/types/properties.simple";
    import { toEnumEntries } from "../../../utils/content.helper";

    interface Props {
        id?: string;
        value: string;
        options: EnumValues | undefined;
        disabled?: boolean;
        onchanged?: (value: string) => void;
    }

    let { id = '', value, options, disabled = false, onchanged }: Props = $props();

    const normalizedOptions = $derived(toEnumEntries(options));

    function change(ev: Event & { currentTarget: HTMLSelectElement; }) {
        onchanged?.(ev.currentTarget.value);
    }
</script>


<select {id} {disabled} {value} onchange={change}>
    {#each normalizedOptions as { id, label }}
    <option value="{id}">{label}</option>
    {/each}
</select>