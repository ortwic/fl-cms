<script lang="ts" generics="T extends CMSType">
    import type { Snippet } from 'svelte';
    import type { AnyProperty, CMSType } from '../../../packages/firecms_core/types/properties.simple';
    import type { UpdateArgs } from "../../../models/schema.type";
    import Expand from '../../common/ui/Expand.svelte';
    import AnyField from '../fields/AnyField.svelte';

    interface Props {
        open?: boolean;
        title?: string;
        type: string | undefined;
        value: T;
        property: AnyProperty;
        disabled?: boolean;
        onchanged?: (args: UpdateArgs<any>) => void;
        commands?: Snippet;
    }

    let { open = true, title = '', type, value, property, onchanged, commands }: Props = $props();

    const field = $derived(type ?? '');

    function changed<U>(data: U, merge = true) {
        if (data !== undefined && data !== null) {
            onchanged?.({ data, merge });
        }
    }

</script>

<Expand {open}>
    {#snippet header()}
    <span class="x-flex-full">
        <span class="clear small emphasis">{title || type}</span>
        <div class="commands">
            {@render commands?.()}
        </div>
    </span>
    {/snippet}
    <div class="section">
        <!-- the item of an unknown type has no property, its value goes to the JSON editor -->
        <AnyField {field} property={property || {}} {value} inBlock
            onupdate={({ data, merge }) => changed((data as Record<string, unknown>)[field], merge)} />
    </div>
</Expand>

<style lang="scss">
    .commands {
        padding-right: .2em;
    }

</style>