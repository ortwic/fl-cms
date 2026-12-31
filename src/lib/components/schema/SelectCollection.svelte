<script lang="ts">
    import { link } from "@keenmate/svelte-spa-router";
    import { untrack } from "svelte";
    import { catchError, map, of, switchMap } from "rxjs";
    import type { Collection, Entity } from "../../models/schema.type";
    import Modal from "../common/ui/Modal.svelte";
    import Toolbar from "../common/ui/Toolbar.svelte";
    import { createDocumentStore } from "../../services/project/firestore.helper";
    import { createDocumentSource, DOCUMENT_PAGING } from "../../stores/data-source.store";
    import { showError } from "../../stores/notification.store";

    import SelectCollection from "./SelectCollection.svelte";
    import { preventDefault } from "../../utils/event.helper";
    import { readDocumentTitle, sortPropertiesByOrder } from "../../utils/content.helper";

    interface Props {
        item: Collection;
        path: string;
    }

    let { item, path }: Props = $props();

    let lastSelectedId = $state('');
    const contentStore$ = createDocumentStore(untrack(() => path));
    const source$ = createDocumentSource(contentStore$, { idField: 'id', ...DOCUMENT_PAGING });
    const navigation$ = source$.pipe(
        switchMap(source => source),
        map(documents => documents.map(d => navigationInfo(d))),
        catchError((error) => {
            showError(`Cannot read "${path}": ${error.message}`);
            return of([]);
        })
    );
    const hasMore$ = source$.pipe(
        switchMap(source => source.hasMore),
        catchError(() => of(false))
    );

    /** The collection of the listed documents, an ancestor of `item`. */
    function listedCollection(depth: number): Collection | undefined {
        let collection: Collection | undefined = item;
        while (collection && (collection.pathSegments?.length ?? 0) > depth) {
            collection = collection.parent;
        }
        return collection;
    }

    function navigationInfo(document: Entity) {
        const { id } = document;
        const segments = item.pathSegments || item.path.split('/');
        const current = segments.indexOf(path.split('/').pop()!) + 1;
        // parents keep the stored key order of their properties
        const properties = sortPropertiesByOrder(listedCollection(current)?.properties ?? {});
        return {
            id,
            title: readDocumentTitle(properties, document),
            nested: segments.length > current + 1,
            path: `${path}/${id}/${segments[current]}`
        };
    }

</script>

{#snippet label(id: string, title: string)}
    <span class="document-label">
        {#if title}
        <span class="document-title" {title}>{title}</span>
        <span class="document-id" title={id}>(<span class="shortened">{id}</span>)</span>
        {:else}
        {id}
        {/if}
    </span>
{/snippet}

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{path}</span>
    {/snippet}
</Toolbar>
<ul>
    {#each $navigation$ as nav}
    {#if nav.nested}
    <li>
        <!-- svelte-ignore a11y_interactive_supports_focus -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_missing_attribute -->
        <a role="button" onclick={preventDefault(() => lastSelectedId = nav.id)} class="pointer">
            {@render label(nav.id, nav.title)}
        </a>
        <Modal open={lastSelectedId === nav.id} width="max-content" onclose={() => (lastSelectedId = '')}>
            {#if lastSelectedId === nav.id}
            <SelectCollection {item} path={nav.path} />
            {/if}
        </Modal>
    </li>
    {:else}
    <li>
        <a role="button" use:link href='/page/{nav.path}'>
            {@render label(nav.id, nav.title)}
        </a>
    </li>
    {/if}
    {/each}
</ul>
{#if $hasMore$}
<button class="btn" onclick={() => $source$.loadNextPage()}>Load more</button>
{/if}

<style>
    ul {
        list-style: none;
    }

    li {
        margin: .5rem 1rem;
    }

    /* a box which limits the label, the negative margin keeps the line as high as that of a text link */
    li a {
        display: inline-block;
        box-sizing: border-box;
        max-width: 100%;
        margin-block: calc(-.6em - 1px);
    }

    .document-label {
        display: flex;
        gap: .4em;
        white-space: nowrap;
    }

    .document-title {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .document-id {
        display: inline-flex;
        flex-shrink: 0;
        color: var(--color-text-disabled);
    }

    .shortened {
        max-width: 8ch;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
</style>