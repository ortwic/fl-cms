<script lang="ts">
    import { DEFAULT_STORAGE_PATH } from '../../../schema/property-snippets';
    import type { StorageConfig } from "../../../packages/firecms_core/types/properties.simple";
    import type { StorageFile } from "../../../models/storage.type";
    import { resolveFileUrl$ } from "../../../services/storage/storage.service";
    import MediaDialog from "../../media/MediaDialog.svelte";
    import Input from "../../common/ui/Input.svelte";
    
    interface Props {
        value: string;
        storage?: StorageConfig;
        disabled?: boolean;
        alt?: string;
        onchanged?: (value: string) => void;
    }

    let { value, storage, disabled = false, alt = '', onchanged }: Props = $props();

    // follows `value`, but shows a selection right away
    let shown = $derived(value);
    let open = $state(false);

    const url$ = $derived(resolveFileUrl$(shown));
    
    function showDialog() {
        if (!disabled) {
            open = true;
        }
    }

    function select(storage: StorageConfig, item?: StorageFile) {
        if (item) {
            shown = item.url;
            onchanged?.(storage.storeUrl ? item.url : item.path);
        } else {
            shown = '';
            onchanged?.('');
        }
        open = false;
    }

    function update(url: string) {
        shown = url;
        onchanged?.(url);
    }

    function applyUrl(url: string) {
        update(url);
        open = false;
    }
</script>

{#if storage}
<button title="Select image" {disabled} onclick={showDialog}>
    {#if shown}
    <img src={$url$} {alt} class="preview" />
    {:else}
    <span>None</span>
    {/if}
</button>

<MediaDialog {open} accept="image/*" path={storage?.storagePath || DEFAULT_STORAGE_PATH} value={$url$} onclose={() => open = false}
    onselect={(item) => select(storage, item)} onurl={applyUrl} onremove={() => select(storage)}/>
{:else}
<span>
    {#if shown}
    <img src={shown} {alt} class="preview" />
    <Input type="url" value={shown} placeholder={alt} {disabled} onchanged={(detail) => update(detail)}/>
    {:else}
    <span>None</span>
    {/if}
</span>
{/if}

<style lang="scss">
    button:has(img) {
        padding: 0;
    }
</style>