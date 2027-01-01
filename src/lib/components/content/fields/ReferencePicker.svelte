<script lang="ts">
    import { untrack } from 'svelte';
    import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
    import { createDocumentStore, createSchemaStore } from '../../../services/project/firestore.helper';
    import { createDocumentSource, DOCUMENT_PAGING } from '../../../stores/data-source.store';
    import { showError } from '../../../stores/notification.store';
    import { readReferenceTitle } from '../../../utils/content.helper';
    import { focusWhenDialogShown } from '../../../utils/event.helper';
    import DocumentLabel from '../../common/ui/DocumentLabel.svelte';
    import Toolbar from '../../common/ui/Toolbar.svelte';

    interface Props {
        /** The collection to pick from. */
        path: string;
        previewProperties?: string[];
        /** Path of the document which is referenced now. */
        selected?: string;
        onselect?: (id: string) => void;
    }

    let { path, previewProperties, selected = '', onselect }: Props = $props();

    let search = $state('');

    const source$ = createDocumentSource(createDocumentStore(untrack(() => path)), { idField: 'id', ...DOCUMENT_PAGING });
    const schema$ = createSchemaStore().pipe(
        switchMap((store) => store.getCollectionFromFullPath(untrack(() => path))),
        startWith(null),
    );
    const documents$ = combineLatest([source$.pipe(switchMap((source) => source)), schema$]).pipe(
        map(([documents, collection]) => documents.map((document) => ({
            id: document.id,
            title: readReferenceTitle(collection?.properties, untrack(() => previewProperties), document),
        }))),
        catchError((error) => {
            showError(`Cannot read "${path}": ${error.message}`);
            return of([]);
        })
    );
    const hasMore$ = source$.pipe(
        switchMap((source) => source.hasMore),
        catchError(() => of(false))
    );

    const matches = $derived(($documents$ ?? []).filter(({ id, title }) =>
        `${title} ${id}`.toLowerCase().includes(search.trim().toLowerCase())));
</script>

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{path}</span>
    {/snippet}
</Toolbar>
<input type="search" aria-label="Search" placeholder="Search" bind:value={search} use:focusWhenDialogShown />
<ul>
    {#each matches as { id, title } (id)}
    <li>
        <button type="button" class="btn clear" class:hl={selected === `${path}/${id}`} onclick={() => onselect?.(id)}>
            <DocumentLabel {id} {title} />
        </button>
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

    li button {
        max-width: 100%;
        text-align: left;
    }
</style>
