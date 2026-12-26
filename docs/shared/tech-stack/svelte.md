# Svelte

On top of the [style guide](../style-guide.md).

- Component files in PascalCase.
- Events are callback props (`onchanged`, `onupdate`, `onselect`, `onclose` …).
- A component is only in runes mode once it uses a rune itself.
- `$store` subscribes only when read; a stream must not write component state.
- `$effect` and `onMount` run in declaration order; `$effect.pre` runs before both.
- Objects of libraries such as Firestore, CodeMirror or Tabulator: `$state.raw` instead of `$state` (proxies).
