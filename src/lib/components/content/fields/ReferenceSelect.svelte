<script lang="ts">
    import { doc, type DocumentReference } from 'firebase/firestore';
    import { link } from '@keenmate/svelte-spa-router';
    import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
    import { createDocumentStore, createSchemaStore, currentFirestore$ } from '../../../services/project/firestore.helper';
    import { showError } from '../../../stores/notification.store';
    import { readReferenceTitle } from '../../../utils/content.helper';
    import { toDocumentPath } from '../../../utils/firestore-values';
    import { trimSlashes } from '../../../utils/string.helper';
    import Modal from '../../common/ui/Modal.svelte';
    import ReferencePicker from './ReferencePicker.svelte';

    interface Props {
        id?: string;
        /** A reference, data stored as text names the path or the id of the document. */
        value: DocumentReference | string | null | undefined;
        /** Restricts the choice to one collection, without it every collection is offered. */
        path?: string;
        previewProperties?: string[];
        placeholder?: string;
        disabled?: boolean;
        onchanged?: (value: DocumentReference | null) => void;
    }

    let { id = '', value, path = '', previewProperties, placeholder, disabled = false, onchanged }: Props = $props();

    // follows `value`, but shows a selection right away
    let shown = $derived(value);
    let open = $state(false);

    const collectionPath = $derived(trimSlashes(path) ?? '');
    // an id alone belongs to the collection, if the path leads to one
    const idCollection = $derived(collectionPath.split('/').length % 2 ? collectionPath : '');
    const documentPath = $derived(typeof shown === 'string' ? toDocumentPath(shown, idCollection) ?? '' : shown?.path ?? '');
    const label = $derived(documentPath || (typeof shown === 'string' && shown) || placeholder || 'Select document');
    const info$ = $derived(createInfo(documentPath));

    /** What is known about the referenced document: its title or that it does not exist. */
    function createInfo(referencePath: string) {
        const segments = referencePath.split('/');
        const documentId = segments.pop();
        const parent = segments.join('/');
        const empty = { title: '', isMissing: false };
        if (!referencePath) {
            return of(empty);
        }
        return combineLatest([
            createSchemaStore().pipe(switchMap((store) => store.getCollectionFromFullPath(parent))),
            createDocumentStore(parent).pipe(switchMap((store) => store.getDocument(documentId))),
        ]).pipe(
            map(([collection, document]) => ({
                title: document ? readReferenceTitle(collection?.properties, previewProperties, document) : '',
                isMissing: document === undefined,
            })),
            catchError((error) => {
                showError(`Cannot read "${referencePath}": ${error.message}`);
                return of(empty);
            }),
            startWith(empty),
        );
    }

    function update(next: DocumentReference | null) {
        shown = next;
        onchanged?.(next);
        open = false;
    }

    function select(targetPath: string) {
        update(doc($currentFirestore$!, targetPath));
    }
</script>

<div class="reference">
    <button type="button" {id} class="input target" title="Select document" {disabled} onclick={() => open = true}>
        {#if $info$.title}
        <span>{$info$.title}</span>
        {/if}
        <span class="path" class:small={!!$info$.title}>{label}</span>
        {#if $info$.isMissing}
        <span class="small hl">Document not found</span>
        {/if}
    </button>
    {#if shown}
    <button type="button" class="icon clear" title="Remove reference" {disabled} onclick={() => update(null)}>
        <i class="bx bx-x"></i>
    </button>
    {/if}
    {#if documentPath}
    <a use:link href="/page/{documentPath}" title="Open document"><i class="bx bx-link-external"></i></a>
    {/if}
</div>

<Modal {open} width="32rem" onclose={() => open = false}>
    {#if open}
    <ReferencePicker path={collectionPath} {previewProperties} selected={documentPath} onselect={select} />
    {/if}
</Modal>

<style>
    .reference {
        display: flex;
        align-items: center;
        gap: .5rem;
    }

    .target {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        text-align: left;
        font-weight: normal;
        overflow-wrap: anywhere;
    }
</style>
