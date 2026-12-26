# Firebase

On top of the [style guide](../style-guide.md).

- Integration tests (`*.test.ts`) need the Firestore emulator: use them when the result depends on merge, batches,
  queries and cursors or security rules. Unit tests (`*.spec.ts`) run without it.
- To check in the browser without emulator: real Firestore SDK with `disableNetwork`, replace `firebase/auth` and
  `firebase/storage` with fakes via Vite alias, serve `getCountFromServer` from the cache.
