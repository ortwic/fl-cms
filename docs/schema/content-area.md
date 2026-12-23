# Content area of a collection

How the content area is defined in the schema today, and the decision on how to make it visible. Facts below come from
reading `content.service.ts`, `content.helper.ts` and `Document.svelte` (2026-12-22), nothing was run.

## Today

- The property with the key `content` is the content area of a collection. This is a deliberate deviation from FireCMS
  for the MVP. The constraint is `const contentKey` in `content.service.ts`. A document stores it in the field
  `content` as a list of `{ type, value }` blocks (`Content` in `models/content.type.ts`).
- Its data type must be `set`. The block types are the properties of `oneOf.properties`
  (`arrayPropertyToMapProperty` returns nothing for any other type).
- `ContentService.properties` removes the field `content` from the detail fields whatever its type is. The document view
  shows "Details of ..." for all other root properties and the content area for `content`.
- Fails silently: if `content` is not a `set`, the field disappears from the details and "Add section" is disabled, with
  no message. That contradicts the rule that errors show up in the UI.

## Decision (2026-12-22)

Keep the convention, but make it visible and checked, so the schema stays thin. No flag such as `isContent`.

- The key is defined in one place that the schema editor can use as well, not only the content service.
- The `+` menu of the schema editor offers a "Content area" entry. It adds `content` as a `set` on the root level and is
  disabled if the key exists already.
- The editor shows that `content` is a reserved key that only counts as a `set`, and reports a `content` of another
  type instead of failing silently (how and where is open, to be decided with the UI).

## Considered, not chosen

- A second field beside `properties` in the collection (e.g. `content`). The structure would enforce "exactly once",
  and no key convention is needed. But the schema editor edits only the property list today, and existing schemas would
  need a migration. A candidate if the editor ever edits more than the property list.
- Its own data type for the content area instead of `set`. It moves the flag into the type, "exactly once" stays a rule.
- The first root-level `set` is the content area. It needs no key convention, but makes a `set` on the root level
  impossible for other uses. Whether a schema uses one today is not known.

## Plan (#D15)

One commit per step:

1. Define the key in `models/content.type.ts`, used by the content service and the schema editor.
2. `+` menu on the root level: entry "Content area", disabled if `content` exists.
3. Show the key as reserved and report a `content` of another type.
4. Update this document, remove #D15 from `AGENTS.md`.

Open:

- Entry "Content area": insert the `set` directly, or open the dialog with the key fixed.
- Where the reserved key and a wrong type are shown.
