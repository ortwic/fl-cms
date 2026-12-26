# Tech stack

Specifics of the technologies in this project, on top of the [style guide](../shared/style-guide.md).

## Project

- Folders by type (`components/`, `stores/`, `utils/`).
- Component files in PascalCase.
- Compare arrays independent of their order with `expect(actual).to.have.members([...])` (chai, same members and
  same length, `.deep.members` for objects and nested arrays).

## Svelte

- Events are callback props (`onchanged`, `onupdate`, `onselect`, `onclose` …).
  Exception: `bytemd` in `MarkdownEditor.svelte` only offers `on:change`.
- `preventDefault` through `lib/utils/event.helper.ts`.
- Error messages are shown with `showError`.
- A component is only in runes mode once it uses a rune itself.
- `$store` subscribes only when read; a stream must not write component state.
- `$effect` and `onMount` run in declaration order; `$effect.pre` runs before both.
- Objects for Firestore, CodeMirror or Tabulator: `$state.raw` instead of `$state` (proxies).

## RxJS

- State and streams run through RxJS. Derived streams get `shareReplay` (central instances `refCount: false`,
  Firestore listeners `refCount: true`; `currentStorage$` deliberately `true`). `BehaviorSubject` stays private.

## Firebase

- Integration tests (`*.test.ts`) need the Firestore emulator: use them when the result depends on merge, batches,
  queries and cursors or security rules. Unit tests (`*.spec.ts`) run without it.

## Checks

    pnpm install          # also after applying a patch that touches a package.json
    pnpm test:once        # needs the Firestore emulator
    pnpm vite build
    pnpm check

A successful build proves nothing about runtime behaviour.

To check in the browser without emulator: real Firestore SDK with `disableNetwork`, replace `firebase/auth` and
`firebase/storage` with fakes via Vite alias, serve `getCountFromServer` from the cache.
