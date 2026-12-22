# Property fields and their effect in the app

Which fields of the property types (`src/lib/packages/firecms_core/types/properties.simple.ts`) the app evaluates and
which it does not. This is the base for a later thinning of the schema, it does not decide anything. Fl-CMS is meant to
be light and lean: a field that only describes and changes nothing adds no value.

How it was checked (2026-12-20, `main` at `f47031a`): `grep` for the field names over `src`, without `firecms_core`,
generated schemas, templates, `schema_inference` and tests, then reading the files that consume property definitions
(`content.helper.ts`, `column.helper.ts`, `PropertyMap.svelte`, `Section.svelte`, `ImageSelect.svelte`). Nothing was
run. A reference found does not prove the right effect, and no reference found does not exclude a use that `grep` does
not see, e.g. a field read through a spread (_not verified_).

## Evaluated by the app

| Field                   | Type        | Effect, where                                                        |
| ----------------------- | ----------- | -------------------------------------------------------------------- |
| `dataType`              | all         | decides the editor, column and default value                         |
| `name`                  | all         | label, e.g. title of a key-value map (`PropertyMap.svelte`)          |
| `order`                 | all         | sort order of the properties, sorted in `SchemaStore` on load        |
| `defaultValue`          | all         | initial value of a new entry (`content.helper.ts`)                   |
| `readOnly`              | all         | table cell is not editable (`column.helper.ts`)                      |
| `editable`              | all         | form field is disabled if `false` (`PropertyMap.svelte`)             |
| `columnWidth`           | all         | column width (`column.helper.ts`)                                    |
| `multiline`             | `string`    | multi-line input (`Section.svelte`)                                  |
| `markdown`              | `string`    | markdown editor (`PropertyMap.svelte`, `content.helper.ts`)          |
| `enumValues`            | `string`    | select in the form and in the table (`PropertyMap.svelte`, `column.helper.ts`) |
| `url`                   | `url`       | link, or preview type (`content.helper.ts`)                          |
| `keyValue`              | `map`       | key-value table with columns (`PropertyMap.svelte`, `Section.svelte`) |
| `autoValue`             | `date`      | value set on create or update, field disabled (`PropertyMap.svelte`, `content.helper.ts`) |
| `storage.storagePath`   | `file`      | path of the image dialog (`ImageSelect.svelte`)                      |
| `storage.storeUrl`      | `file`      | stores the URL instead of the path (`ImageSelect.svelte`, `MarkdownEditor.svelte`) |
| `preview`               | `file`      | `image` shows a thumbnail in the table (`column.helper.ts`)          |

## No evaluation found

| Field                                  | Where it is still found                                              |
| -------------------------------------- | -------------------------------------------------------------------- |
| `hideFromCollection`                   | nowhere                                                              |
| `pickOnlySomeKeys`                     | nowhere                                                              |
| `spreadChildren`                       | nowhere                                                              |
| `previewProperties`                    | nowhere                                                              |
| `longDescription`                      | nowhere                                                              |
| `propertyConfig`                       | nowhere                                                              |
| `storage.maxSize`                      | nowhere                                                              |
| `validation.uniqueInArray`             | nowhere                                                              |
| `validation.requiredMessage`           | nowhere                                                              |
| `validation` (`required`, `unique`)    | templates and `validation_builder.ts` of the inference generate it; the hits of `unique` and `required` in the app code are other things (HTML attribute, texts, `array.extension.ts` and `input.helper.ts` not looked at in detail) |
| `storage.acceptedFiles`                | 6 templates, inference; no filter in the upload                      |
| `storage.metadata`                     | 1 template                                                           |
| `storage.fileName`                     | nowhere in the schema context (the hits are unrelated)               |
| `previewAsTag`                         | 1 template                                                           |
| `clearable`                            | 1 template; the hits in the app are Tabulator options (`table/templates`) |
| `expanded`                             | `expanded` of `Expand.svelte` is a UI prop, not the schema field     |
| `email`                                | inference                                                            |
| `disabled` (on the property)           | components have their own `disabled` prop, the property flag is not read |
| `mode` (on `date`)                     | the hits are unrelated (`ResponsiveLayout.ts`, text of the bulk edit) |
| `oneOf.typeField`, `oneOf.valueField`  | 1 template each; the consumer in `Section.svelte` was not checked    |

## Not checked

- `description`.
- `enumValues` on `number`.
- `reference` (`path`, `previewProperties`) and `geopoint`. Both are not in the `dataType` enum of the editor schema.
- `propertiesOrder`: dropped with #D6, but still in the types and in the editor schema.

## Open

Nothing here is decided. Ideas and questions for a later clean-up:

- Rule: a field stays in the schema only if the app evaluates it, otherwise it is removed. If it is needed later, it is
  added again together with its evaluation.
- Where the thinned types would live: `properties.simple.ts` is in `firecms_core/types/`, where mirrored FireCMS files
  are not to be changed.
- The editor schema `property-claude-ai.schema.json` has to follow (remove keys by hand or regenerate), as its own task.
- Existing schemas in Firestore that contain removed fields keep working, the app ignores them. The editor schema
  would report them as unknown until they are deleted in the editor.
- The dialog of [property-snippets.md](property-snippets.md) offers all relevant fields of a type, so a field that is
  removed from the app has to be removed from the dialog, too.
- Idea, also for this clean-up (then more a refactoring than a thinning): split the type `map`. The `keyValue` mode is
  very special (a key-value table with arbitrary keys, shown by `DynamicMap`), it has little in common with a map that
  has fixed child `properties`. It could become its own type, e.g. `table` or `dictionary`. This follows the rule of
  thumb of `schema-editor.md`: where FireCMS puts a flag on an existing property, Fl-CMS prefers an explicit data type.
  It would touch the types, the editor schema, `PropertyMap.svelte`, `Section.svelte` and the existing schemas in
  Firestore (migration). Not decided and not part of the property dialog task.
