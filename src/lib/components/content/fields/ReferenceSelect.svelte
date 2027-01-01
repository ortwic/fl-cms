<script lang="ts">
    import { doc, type DocumentReference } from 'firebase/firestore';
    import { link } from '@keenmate/svelte-spa-router';
    import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
    import { createDocumentStore, createSchemaStore, currentFirestore$ } from '../../../services/project/firestore.helper';
    import { showError } from '../../../stores/notification.store';
    import { readReferenceTitle } from '../../../utils/content.helper';
    import { toDocumentPath } from '../../../utils/firestore-values';
    import { trimSlashes } from '../../../utils/string.helper';
    import Input from '../../common/ui/Input.svelte';
    import Modal from '../../common/ui/Modal.svelte';
    import ReferencePicker from './ReferencePicker.svelte';

    interface Props {
        id?: string;
        value: DocumentReference | null | undefined;
        /** The referenced collection, without it a document cannot be picked from a list. */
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
    let rejections = $state(0);

    const trimmedPath = $derived(trimSlashes(path) ?? '');
    const collectionPath = $derived(trimmedPath.split('/').length % 2 ? trimmedPath : '');
    const documentPath = $derived(shown?.path ?? '');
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

    function enterPath(text: string) {
        const targetPath = toDocumentPath(text, collectionPath);
        if (!text.trim()) {
            update(null);
        } else if (targetPath) {
            select(targetPath);
        } else {
            showError(`'${text}' is not a path of a document`);
            rejections++;
        }
    }
</script>

<div>
    <div class="reference">
        {#key rejections}
            <Input type="text" {id} placeholder={placeholder ?? `${collectionPath || 'collection'}/id`} value={documentPath}
                {disabled} onchanged={enterPath} />
        {/key}
        <button type="button" class="icon clear" disabled={disabled || !collectionPath} onclick={() => open = true}
            title={collectionPath ? 'Select document' : 'Set the collection path in the schema to select a document'}>
            <i class="bx bx-folder-open"></i>
        </button>
        {#if documentPath}
        <button type="button" class="icon clear" title="Remove reference" {disabled} onclick={() => update(null)}>
            <i class="bx bx-x"></i>
        </button>
        <a use:link href="/page/{documentPath}" title="Open document"><i class="bx bx-link-external"></i></a>
        {/if}
    </div>
    {#if $info$.isMissing}
    <span class="small hl">Document not found</span>
    {:else if $info$.title}
    <span class="small">{$info$.title}</span>
    {/if}
</div>

<Modal {open} width="32rem" onclose={() => open = false}>
    {#if open}
    <ReferencePicker path={collectionPath} {previewProperties} selected={documentPath}
        onselect={(documentId) => select(`${collectionPath}/${documentId}`)} />
    {/if}
</Modal>

<style>
    .reference {
        display: flex;
        align-items: center;
        gap: .5rem;
    }
</style>
