<script lang="ts">
    import { untrack } from "svelte";
    import { BehaviorSubject } from "rxjs";
    import Modal from "../common/ui/Modal.svelte";
    import Toolbar from "../common/ui/Toolbar.svelte";
    import type { StorageFile } from "../../models/storage.type";
    import { confirmed } from "../../utils/input.helper";
    import MediaBrowser from "./MediaBrowser.svelte";
    import UrlPreview from "../common/ui/UrlPreview.svelte";

    interface Props {
        path: string | undefined;
        value?: string | null;
        name?: string;
        open?: boolean;
        accept?: string;
        urlTitle?: string;
        onselect?: (file: StorageFile) => void;
        onurl?: (url: string) => void;
        onremove?: () => void;
        onclose?: () => void;
    }

    let { path, value = '', name = '', open = false, accept, urlTitle = 'Image URL', onselect, onurl, onremove, onclose }: Props = $props();

    const urlSubject = new BehaviorSubject(untrack(() => path) ?? '');
    const url$ = urlSubject.asObservable();

    /** Enter in the URL field takes over the edited url, as long as it is not empty and has changed. */
    function applyUrl(ev: KeyboardEvent) {
        const url = (ev.currentTarget as HTMLTextAreaElement).value.trim();
        if (confirmed(ev) && url && url !== value) {
            onurl?.(url);
        }
    }
</script>

<Modal {open} onclose={() => onclose?.()}>
    <div class="x-grid">
        {#if value}
        <UrlPreview url={value} type="image" alt={name} />
        {:else}
        <button class="preview">None</button>
        {/if}
        <span class="y-grid">
            <Toolbar width="100%">
                <button class="icon clear" title="Remove" onclick={() => onremove?.()}>
                    <i class="bx bx-trash"></i>
                </button>
                {#snippet title()}
                <span>Select from library</span>
                {/snippet}
            </Toolbar>
            <textarea title={urlTitle} onkeyup={applyUrl}>{value}</textarea>
        </span>
        <div class="colspan">
            <MediaBrowser path={url$} {accept}
                onfileselect={(file) => onselect?.(file)}
                onfolderchange={(url) => urlSubject.next(url)} />
        </div>
    </div>
</Modal>

<style lang="scss">
    .preview {
        min-width: 12em;
    }

    .x-grid {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 1rem;

        .colspan {
            grid-column: 1 / span 2;
        }
    }

    .y-grid {
        display: grid;
        grid-template-rows: auto 1fr;
        gap: 1rem;
    }
</style>