<script lang="ts">
    import { catchError, of, switchMap } from "rxjs";
    import type { PreviewType, StorageConfig } from "../../../packages/firecms_core/types/properties.simple";
    import type { StorageFile } from "../../../models/storage.type";
    import { DEFAULT_STORAGE_PATH } from '../../../schema/property-snippets';
    import { currentStorage$ } from "../../../stores/storage/storage.service";
    import { isRelativeUrl } from "../../../utils/string.helper";
    import ImageDialog from "../../media/ImageDialog.svelte";
    import Input from "../../common/ui/Input.svelte";
    import UrlPreview from "../../common/ui/UrlPreview.svelte";

    interface Props {
        id?: string;
        value: string;
        storage: StorageConfig;
        type?: PreviewType;
        placeholder?: string;
        disabled?: boolean;
        onchanged?: (value: string) => void;
    }

    let { id = '', value, storage, type, placeholder = '', disabled = false, onchanged }: Props = $props();

    // follows `value`, but shows a selection right away
    let shown = $derived(value);
    let open = $state(false);

    // a path without a file in the storage has no preview, the field stays usable
    const url$ = $derived(isRelativeUrl(shown)
        ? currentStorage$.pipe(
            switchMap((service) => service.getFileUrl(shown)),
            catchError(() => of(''))
        )
        : of(shown));

    function update(next: string) {
        shown = next;
        onchanged?.(next);
        open = false;
    }

    function select(file: StorageFile) {
        update(storage.storeUrl ? file.url : file.path);
    }
</script>

<div>
    <div class="file">
        <Input type="text" {id} {placeholder} value={shown} {disabled} onchanged={update} />
        <button type="button" class="icon clear" title="Select file" {disabled} onclick={() => open = true}>
            <i class="bx bx-folder-open"></i>
        </button>
    </div>
    <UrlPreview url={$url$ ?? ''} {type} />
</div>

{#if open}
<ImageDialog {open} urlTitle="File URL" accept={storage.acceptedFiles?.join(',')} path={storage.storagePath || DEFAULT_STORAGE_PATH} value={$url$} onclose={() => open = false}
    onselect={select} onurl={update} onremove={() => update('')} />
{/if}

<style>
    .file {
        display: flex;
        align-items: center;
        gap: .5rem;
    }
</style>
