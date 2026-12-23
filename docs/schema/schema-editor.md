# Schema and schema editor

Notes on the schema model of Fl-CMS, how schema changes are stored and which questions are open for a property editor
UI. Statements marked _not verified_ come from reading the code or from memory and have not been run or tested.

## Based on FireCMS

The schema model is based on [FireCMS](https://firecms.co/docs/collections/): collections with properties, and the
property types described in the [FireCMS property docs](https://firecms.co/docs/properties/). The types were taken over
from FireCMS and adapted, see `src/lib/packages/firecms_core/types/` (`properties.simple.ts` is the reference).

Only a fraction of the FireCMS features is implemented. Advanced features such as validation are not supported yet,
and the `geopoint` type is defined but not supported (comment in `properties.simple.ts`). Everything that is not
defined in `properties.simple.ts` is not part of the Fl-CMS schema.

### Differences to FireCMS

Rule of thumb: where FireCMS puts a flag on an existing property, Fl-CMS prefers an explicit data type. Properties
overloaded with flags are hard to read and to validate.

| Fl-CMS                                | FireCMS                                                    |
| ------------------------------------- | ---------------------------------------------------------- |
| `url` (`UrlProperty`), with `url: boolean \| PreviewType` and `email` | flags `url` and `email` of the `string` property |
| `file` (`FileProperty`), with `storage` and `preview` | flag `storage` of the `string` property      |
| `array` repeats one property type only (`of`) | `array` can also have `oneOf`                      |
| `set` (`BlockSetProperty`), array of typed blocks with `oneOf` | `array` with `oneOf`                        |
| `map` with `keyValue`, can define column definitions | `keyValue` without column definitions (_not verified_) |

Only the first two rows were checked against the FireCMS docs
([string property](https://firecms.co/docs/properties/config/string/)). The other rows are taken from the README of
Fl-CMS and from the types. A short version of this list is in the data models section of the README.

The code editor of the collection editor validates against `src/lib/schema/property.schema.json` (hand written, draft-07
with `if`/`then` per `dataType`). The linter of `codemirror-json-schema` is hardcoded to draft-04, which ignores
`if`/`then`, so the package is patched (`patches/`).

## Schema definition

- `property-claude-ai.schema.json` is the schema that works best so far. Generating it from the type definitions did not
  work well.
- Fl-CMS deviates from the FireCMS types and does not need all of them. The goal is a lighter CMS.
- A new JSON schema is written in a session of its own, on the branch `develop/schema-definition`.
- At the end, the leftovers are removed: the replaced schema, `property-record.schema.json`, `properties.explicit.ts`,
  the script `setup:schema`, the package `ts-json-schema-generator` and the TODO in `CollectionEditor.svelte`. They are
  still available in commit `b4b5329`.
  
## Storage

- The schema lives in the Firestore it is used for, in the collection `__schema`. There is one document per root
  collection, subcollections are nested in the array `subcollections`, and every node has `properties`.
- `CollectionEditor.svelte` is a quick win to get an MVP running: a code editor (YAML/JSON) that holds the complete
  property list of one collection. Templates and "infer from data" also produce a complete list. Saving calls
  `SchemaStore.updateProperties(item)`.
- A UI that edits single properties (add, change, remove) does not exist yet. How far it will go is open.

### Write paths of `SchemaStore`

| Method                     | Preparation                                                   | Write                                    |
| -------------------------- | ------------------------------------------------------------- | ---------------------------------------- |
| `createCollections(path)`  | `mergeTree(existing, newDoc)`, matches subcollections by `id` | `setDocument(doc, true)`                 |
| `updateProperties(target)` | replaces the properties of the node at `target.path`          | `setDocument(root, false)`               |
| `removeCollections(path)`  | removes the subcollection from the tree                       | `setDocument(root, false)`, or delete the document for a root collection |

Every change on any level reads the whole root document, changes it in memory and writes it back. Properties and
subcollections share one document, and `subcollections` is an array. Firestore cannot address single array elements
by field path (_not verified_), so a granular write per node is not possible. The write is not a transaction.

### Contract of `updateProperties`

`updateProperties(target)` **replaces** the properties of the collection at `target.path` with `target.properties`.
A property that is missing in `target.properties` is removed. The caller is responsible for passing the complete list,
nothing in the service checks it.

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

The first UI step (a dialog that inserts a property snippet into the code editor) is described in
[property-snippets.md](property-snippets.md). It does not need the granular methods, because the editor still holds
the complete list.
