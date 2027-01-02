<script lang="ts">
    import { untrack } from 'svelte';
    import { catchError, map, of, switchMap } from 'rxjs';
    import type { Collection } from '../../../models/schema.type';
    import { createDocumentStore } from '../../../services/project/firestore.helper';
    import { createDocumentSource, DOCUMENT_PAGING } from '../../../stores/data-source.store';
    import { showError } from '../../../stores/notification.store';
    import { readReferenceTitle } from '../../../utils/content.helper';
    import { focusWhenDialogShown } from '../../../utils/event.helper';
    import DocumentLabel from '../../common/ui/DocumentLabel.svelte';

    /** The documents of one collection, to choose one of them. */
    interface Props {
        path: string;
        /** The schema of the collection, it tells how its documents are named. */
        collection?: Collection;
        previewProperties?: string[];
        /** Path of the document which is referenced now. */
        selected?: string;
        onpick: (id: string) => void;
        /** Offers to go on into the subcollections of a document. */
        onopen?: (id: string) => void;
    }

    let { path, collection, previewProperties, selected = '', onpick, onopen }: Props = $props();

    let search = $state('');

    const source$ = createDocumentSource(createDocumentStore(untrack(() => path)), { idField: 'id', ...DOCUMENT_PAGING });
    const documents$ = source$.pipe(
        switchMap((source) => source),
        catchError((error) => {
            showError(`Cannot read "${path}": ${error.message}`);
            return of([]);
        })
    );
    const hasMore$ = source$.pipe(
        switchMap((source) => source.hasMore),
        catchError(() => of(false))
    );

    const matches = $derived(($documents$ ?? [])
        .map((document) => ({
            id: document.id,
            title: readReferenceTitle(collection?.properties, previewProperties, document),
        }))
        .filter(({ id, title }) => `${title} ${id}`.toLowerCase().includes(search.trim().toLowerCase())));
</script>

<input type="search" aria-label="Search" placeholder="Search" bind:value={search} use:focusWhenDialogShown />
<ul>
    {#each matches as { id, title } (id)}
    <li>
        <button type="button" class="btn clear pick" class:hl={selected === `${path}/${id}`} onclick={() => onpick(id)}>
            <DocumentLabel {id} {title} />
        </button>
        {#if onopen}
        <button type="button" class="icon clear" title="Subcollections of {title || id}" onclick={() => onopen(id)}>
            <i class="bx bx-chevron-right"></i>
        </button>
        {/if}
    </li>
    {:else}
    <li class="italic">No documents found</li>
    {/each}
</ul>
{#if $hasMore$}
<button type="button" class="btn" onclick={() => $source$.loadNextPage()}>Load more</button>
{/if}

<style>
    ul {
        list-style: none;
        padding: 0;
        margin: .5rem 0;
    }

    li {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .pick {
        flex: 1;
        min-width: 0;
        text-align: left;
    }
</style>
