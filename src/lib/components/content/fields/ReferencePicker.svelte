<script lang="ts">
    import { switchMap } from 'rxjs';
    import type { Collection } from '../../../models/schema.type';
    import { createSchemaStore } from '../../../services/project/firestore.helper';
    import Toolbar from '../../common/ui/Toolbar.svelte';
    import ReferenceDocuments from './ReferenceDocuments.svelte';

    /**
     * Leads through collections and documents to one document. A location with an odd number of segments
     * is a collection and lists its documents, otherwise it lists the collections to go on with.
     */
    interface Props {
        /**
         * Restricts the choice to one collection, as path of the schema (`websites/authors`) or of the database
         * (`websites/1/authors`).
         */
        path?: string;
        previewProperties?: string[];
        /** Path of the document which is referenced now. */
        selected?: string;
        onselect?: (documentPath: string) => void;
    }

    let { path = '', previewProperties, selected = '', onselect }: Props = $props();

    const collections$ = createSchemaStore().pipe(switchMap((store) => store.collections$));
    const collections = $derived($collections$ ?? []);

    const toSchemaPath = (segments: string[]) => segments.filter((_, i) => i % 2 === 0).join('/');
    const findCollection = (schemaPath: string) => collections.find((collection) => collection.path === schemaPath);

    const pathSegments = $derived(path.split('/').filter(Boolean));
    // the levels to go through, if the path names a collection of the schema
    const targetSegments = $derived(findCollection(pathSegments.join('/')) ? pathSegments : []);
    const isRestricted = $derived(pathSegments.length > 0);

    /** Opens the list with the referenced document, if it is one of the offered ones. */
    function findStart(): string[] {
        const parent = selected.split('/').slice(0, -1);
        const isOffered = !isRestricted || toSchemaPath(parent) === pathSegments.join('/') || parent.join('/') === path;
        if (parent.length && isOffered) {
            return parent;
        }
        if (targetSegments.length) {
            return targetSegments.slice(0, 1);
        }
        return pathSegments.length % 2 ? pathSegments : [];
    }

    let visited = $state.raw<string[]>();
    const start = $derived(findStart());
    const location = $derived(visited ?? start);

    const isCollection = $derived(location.length % 2 === 1);
    const level = $derived(Math.ceil(location.length / 2));
    const collection = $derived(findCollection(toSchemaPath(location)));
    // the next collection of the restricted path, not reached yet
    const nextSegment = $derived(targetSegments[level]);
    const children = $derived(location.length
        ? findCollection(toSchemaPath(location.slice(0, -1)))?.subcollections ?? []
        : collections.filter(({ parent }) => !parent));

    const hasSubcollections = (current: Collection | undefined) => !!current?.subcollections?.length;

    function pickDocument(id: string) {
        if (nextSegment) {
            visited = [...location, id, nextSegment];
        } else {
            onselect?.([...location, id].join('/'));
        }
    }

    function goBack() {
        // a restricted path skips the level of its collections
        visited = location.slice(0, isRestricted ? -2 : -1);
    }

    // a path of the database names one collection, there is nothing to go back to
    const canGoBack = $derived(isRestricted ? targetSegments.length > 0 && location.length > 1 : location.length > 0);
</script>

<Toolbar>
    {#snippet title()}
    <span class="no-wrap">{location.join(' / ') || 'Collections'}</span>
    {/snippet}
</Toolbar>
{#if canGoBack}
<button type="button" class="btn clear back" onclick={goBack}>
    <i class="bx bx-chevron-left"></i> Back
</button>
{/if}

{#if isCollection}
    {#if nextSegment}
    <p class="italic">Choose the document which holds the {nextSegment}</p>
    {/if}
    {#key location.join('/')}
    <ReferenceDocuments path={location.join('/')} {collection} {selected} onpick={pickDocument}
        previewProperties={nextSegment ? undefined : previewProperties}
        onopen={!isRestricted && hasSubcollections(collection) ? (id) => visited = [...location, id] : undefined} />
    {/key}
{:else}
    <ul>
        {#each children as child (child.id)}
        <li>
            <button type="button" class="btn clear" onclick={() => visited = [...location, child.id]}>
                <i class="bx bx-folder"></i> {child.id}
            </button>
        </li>
        {:else}
        <li class="italic">No collections found</li>
        {/each}
    </ul>
{/if}

<style>
    ul {
        list-style: none;
        padding: 0;
        margin: .5rem 0;
    }

    .back {
        align-self: start;
    }
</style>
