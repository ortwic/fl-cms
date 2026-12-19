# Schema editor and schema store

Notes on how schema changes are stored and which questions are open for a property editor UI. Status: 2026-12-19.
Statements marked _not verified_ come from reading the code or from memory and have not been run or tested.

## Current state

- The schema lives in the Firestore it is used for, in the collection `__schema`. There is one document per root
  collection, subcollections are nested in the array `subcollections`, and every node has `properties`.
- `CollectionEditor.svelte` is a quick win to get an MVP running: a code editor (YAML/JSON) that holds the complete
  property list of one collection. Templates and "infer from data" also produce a complete list. Saving calls
  `SchemaStore.updateProperties(item)`.
- A UI that edits single properties (add, change, remove) does not exist yet. How far it will go is open.

## Write paths of `SchemaStore`

| Method                       | Preparation                                   | Write                                  |
| ---------------------------- | --------------------------------------------- | -------------------------------------- |
| `createCollections(path)`    | `mergeTree(existing, newDoc)`, matches subcollections by `id` | `setDocument(doc, true)`   |
| `updateProperties(target)`   | replaces the properties of the node at `target.path` | `setDocument(root, false)`      |
| `removeCollections(path)`    | removes the subcollection from the tree       | `setDocument(root, false)`, or delete the document for a root collection |

Every change on any level reads the whole root document, changes it in memory and writes it back. Properties and
subcollections share one document, and `subcollections` is an array. Firestore cannot address single array elements
by field path (_not verified_), so a granular write per node is not possible. The write is not a transaction.

## Contract of `updateProperties`

`updateProperties(target)` **replaces** the properties of the collection at `target.path` with `target.properties`.
A property that is missing in `target.properties` is removed. The caller is responsible for passing the complete list,
nothing in the service checks it.

History: until `dea3601` the editor created its store with the option `merge: false`, and `updateProperties` replaced.
That commit turned the option into the flags `mergeDoc` and `mergeProps` (default `true`). From then on properties
removed in the editor stayed in the schema. The flags were removed again because the editor is the only caller and
always sends the complete list. Tests: `schema.service.test.ts`, "should remove a property that is missing in the
saved collection" and the neighbouring property tests.

## Open: UI for single properties

The question is whether the service has to support single property changes or whether "always pass the complete list"
stays the contract.

**Keep the contract.** A UI that renders the properties holds the complete list anyway, so it can add, change or remove
a key locally and pass the whole list.
- (+) The service stays small, one replace operation, one place to test.
- (-) The list can be stale. If it is edited in two tabs, the later save overwrites the change of the other one.
- (-) The caller is responsible for completeness.

**Granular methods** such as `setProperty(path, key, definition)` and `removeProperty(path, key)`.
- (+) They work on the root document that was just read, not on the state of the UI, so the window for overwriting
  other changes is smaller.
- (-) More API surface and more tests (every operation on every level).
- (-) Without a transaction concurrent edits can still collide. A transaction was not looked into.

Not decided. To be decided when the property UI is designed, in its own feature branch.

## Known limitations and related items

- `createCollections` resets the name of an existing node to its id when a branch is added (`AGENTS.md` #D12). The name
  is not used anywhere yet. A test marked `it.fails` covers it.
- `createCollections(path, mergeDoc)` has a parameter `mergeDoc` that is only ever `true`. With `false` the existing
  tree would be replaced by the new branch alone. Candidate for removal, not done.
- Schemas that already contain duplicated subcollections from before the `mergeTree` fix are not repaired.
- The order of the schema elements is not stable (`AGENTS.md` #D6).
- `CollectionEditor.svelte` writes into `item.properties` directly. Whether `item` is the same instance as in the store
  cache was not checked.
- There is no dedicated test for creating an existing path a second time. In the code it takes the same way as adding
  a second branch (_not verified_ by a test).
