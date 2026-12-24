# Content area of a collection

How the content area is defined in the schema today, and the decision on how to make it visible. Facts below come from
reading `content.service.ts`, `content.helper.ts` and `Document.svelte` (2026-12-22), nothing was run.

## Today

- The property with the key `content` is the content area of a collection. This is a deliberate deviation from FireCMS
  for the MVP. The constraint is `CONTENT_KEY` in `models/content.type.ts`. A document stores it in the field
  `content` as a list of `{ type, value }` blocks (`Content`).
- Its data type must be `set`. The block types are the properties of `oneOf.properties`
  (`arrayPropertyToMapProperty` returns nothing for any other type).
- `ContentService.properties` removes the field `content` from the detail fields whatever its type is. The document view
  shows "Details of ..." for all other root properties and the content area for `content`.
- In the schema editor, the `+` menu of the root level starts with "Content area" while `content` does not exist. It
  inserts `content` as a `set` with the block type `text` (`string`, markdown).
- A `content` of another type is reported in the validation output of the schema editor. The document view does not
  report it: the field disappears from the details and "Add section" is disabled.

## Decision (2026-12-22)

Keep the convention, but make it visible and checked, so the schema stays thin. No flag such as `isContent`.

- The content area is offered as a special template on top of the `+` menu, not as one of the data types.
- A `content` of another type is a validation error in the schema editor.

## Considered, not chosen

- A second field beside `properties` in the collection (e.g. `content`). The structure would enforce "exactly once",
  and no key convention is needed. But the schema editor edits only the property list today, and existing schemas would
  need a migration. A candidate if the editor ever edits more than the property list.
- Its own data type for the content area instead of `set`. It moves the flag into the type, "exactly once" stays a rule.
- The first root-level `set` is the content area. It needs no key convention, but makes a `set` on the root level
  impossible for other uses. Whether a schema uses one today is not known.
