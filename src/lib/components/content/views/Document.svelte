<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import { flip } from 'svelte/animate';
    import { push } from '@keenmate/svelte-spa-router';
    import { combineLatest, map, Observable, switchMap } from 'rxjs';
    import Toolbar from '../../common/ui/Toolbar.svelte';
    import PopupMenu from '../../common/ui/PopupMenu.svelte';
    import { currentClientUser$ } from '../../../stores/app.store';
    import type { ContentService } from '../../../services/project/content.service';
    import Breadcrumb from '../../common/ui/Breadcrumb.svelte';
    import Block from '../areas/Block.svelte';
    import MapItems from '../areas/MapItems.svelte';
    import AnyField from '../fields/AnyField.svelte';
    import DictTable from '../fields/DictTable.svelte';
    import { inputKind } from '../../../utils/property-type';
    import { sortByOrder } from '../../../utils/content.helper';
    import { createListKeys } from '../../../utils/list-keys';

    interface Props {
        contentService$: Observable<ContentService>;
        path: string;
        titles?: string[];
        rootPath?: string;
        commands?: Snippet;
    }

    let { contentService$, path, titles, rootPath = '/page', commands }: Props = $props();

    /**
     * Service, document and content as one consistent snapshot.
     * Emits only when all parts are available, so the template never sees a partial state.
     */
    const view$ = untrack(() => contentService$).pipe(
        switchMap((service) => combineLatest([service.document, service.content]).pipe(
            map(([doc, content]) => doc ? { service, doc, content } : undefined)
        ))
    );

    // the commands of the sections follow the lock of the content
    const disabled = $derived(!$currentClientUser$ || !!$view$?.service.isContentLocked);

    const listKeys = createListKeys();

    let currentIndex: number | undefined;
    let addSectionMenu = $state<PopupMenu>();
    let editSectionMenu = $state<PopupMenu>();

    function showPopupMenu(event: MouseEvent, role: 'add' | 'edit', index?: number) {
        currentIndex = index;
        if (role === 'edit') {
            editSectionMenu?.showPopupMenu(event);
        } else {
            addSectionMenu?.showPopupMenu(event);
        }
    }
</script>

{#snippet commandsOfSection(service: ContentService, doc: any, i: number)}
    <span>
        <button class="icon clear" {disabled} title="Add section"
            onclick={(ev) => showPopupMenu(ev, 'add', i + 1)}>
            <i class="bx bx-plus"></i>
        </button>
        <button class="icon clear" {disabled} title="Move up"
            onclick={() => service.section(i).moveUp(doc)}>
            <i class="bx bx-up-arrow"></i>
        </button>
        <button class="icon clear" {disabled} title="Move down"
            onclick={() => service.section(i).moveDown(doc)}>
            <i class="bx bx-down-arrow"></i>
        </button>
        <button class="icon clear" {disabled} title="Edit section"
            onclick={(ev) => showPopupMenu(ev, 'edit', i)}>
            <i class="bx bx-dots-vertical"></i> <!-- ⋮ -->
        </button>
    </span>
{/snippet}

<header>
    <Toolbar showNav={true}>
        {@render commands?.()}
        {#snippet title()}
        <span>
            <Breadcrumb {path} {titles} isDocumentPath {rootPath} onnavigate={(path) => push(`/${path}`)} />
        </span>
        {/snippet}
    </Toolbar>
</header>

<section class="content-80 document-fields">
    {#if $view$}
        {@const { service, doc, content } = $view$}
        <Block open={!content.length} title="Details of {service.name}">
            {#snippet commands()}
            <span>
                <button class="icon clear" disabled={disabled || !service.hasContentDefinition} title="Add section"
                    onclick={(ev) => showPopupMenu(ev, 'add', 0)}>
                    <i class="bx bx-plus"></i>
                </button>
            </span>
            {/snippet}
            <!-- the document is no value of a field: only the changed field is saved, not the whole document -->
            <MapItems document={doc} properties={Object.fromEntries(sortByOrder(service.properties))}
                onupdate={(args) => service.update(doc, args)} />
        </Block>
        
        <!-- with the document id, so that no card is taken over from another document -->
        {#each listKeys(content) as { item: { type, value }, key }, i (`${doc.id}:${key}`)}
        <div animate:flip={{ duration: 300 }}>
        {#if service.types[type]}
        {@const property = service.types[type]}
        {#snippet sectionCommands()}{@render commandsOfSection(service, doc, i)}{/snippet}
        {#if inputKind(property, value) === 'keyValue'}
        <!-- the table has a header of its own, it takes the commands of the section -->
        <DictTable title={property.name ?? type} description={property.description} record={value as any} columns={(property as any).keyValue}
            commands={sectionCommands}
            disabled={disabled || !!property.readOnly}
            onupdate={(map) => service.section(i).update(doc, { data: map, merge: false })} />
        {:else}
        <Block title={type} description={property.description} commands={sectionCommands}>
            <AnyField name={type} placeholder={type} {property} {value} {disabled}
                onchanged={(data, merge) => service.section(i).update(doc, { data, merge })} />
        </Block>
        {/if}
        {:else}
        <h2 class="input">Property definition for <span class="emphasis">'{type}'</span> not found!</h2>
        {/if}
        </div>
        {/each}

        <PopupMenu bind:this={editSectionMenu}>
            <div class="small popup-menu no-wrap y-flex">
                <button class="btn" {disabled} 
                    onclick={() => currentIndex !== undefined && service.section(currentIndex).remove(doc)}>
                    <span class="emphasis"><i class="bx bx-trash"></i> remove</span>
                </button>
            </div>
        </PopupMenu>

        <PopupMenu bind:this={addSectionMenu}>
            <div class="small popup-menu y-flex">
                <div class="center emphasis" style="margin:.4em .8em">&mdash; Add &mdash;</div>
                {#each Object.keys(service.types) as type}
                    <button class="btn" {disabled} 
                        onclick={() => currentIndex !== undefined && service.section(currentIndex).insert(type, doc)}>
                        <span class="emphasis"> {type}</span>
                    </button>
                {/each}
            </div>
        </PopupMenu>
    {:else}
        <h2 class="emphasis">Document '{path}' not found</h2>
    {/if}
</section>

<style lang="scss">
</style>
