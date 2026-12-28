<script lang="ts">
  import { tick } from "svelte";
  import { preventDefault } from "../../../utils/event.helper";
  import { confirmed } from "../../../utils/input.helper";

  interface Props {
    labels: string[];
    disabled?: boolean;
    onchange?: (labels: string[]) => void;
  }

  let { labels, disabled = false, onchange }: Props = $props();

  let list = $state<string[]>([]);
  let editRefs: Array<HTMLElement | null> = [];

  $effect.pre(() => {
    list = [...labels];
  });

  function emit() {
    list = list.filter(tag => tag.trim());
    const tags = $state.snapshot(list);
    // leaving a tag without editing it is no change
    if (tags.length !== labels.length || tags.some((tag, i) => tag !== labels[i])) {
      onchange?.(tags);
    }
  }

  async function add() {
    list.push("");

    await tick();
    const el = editRefs[list.length - 1];
    el?.focus();
  }

  // no line break in a tag: Enter leaves the field, the blur takes the value over
  const leaveField = preventDefault((event: KeyboardEvent) => (event.target as HTMLElement).blur());

  function remove(index: number) {
    list.splice(index, 1);
    emit();
  }
</script>


<div class="tag-cloud">
  {#each list as _, i}
    <span class="label">
      {#if disabled}
      <span>{list[i]}</span>
      {:else}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <!-- bound, without a text child: Svelte and the browser would both write their own text node -->
      <span contenteditable="true" bind:this={editRefs[i]} bind:textContent={list[i]}
        onkeydown={(ev) => confirmed(ev) && leaveField(ev)}
        onblur={emit}></span>
      <button type="button" title="Remove tag" class="remove" onclick={() => remove(i)}>×</button>
      {/if}
    </span>
  {/each}
  {#if !disabled}
  <button type="button" title="Add tag" class="icon clear" onclick={add}><i class="bx bx-plus"></i></button>
  {/if}
</div>

<style>
  .tag-cloud {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  span[contenteditable="true"] {
    cursor: text;
    outline: none;
  }

  .remove {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 0.9rem;
  }
</style>
