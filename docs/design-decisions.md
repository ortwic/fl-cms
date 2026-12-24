# Design decisions

- The schema (`__schema`) lives in the Firestore it is used for, as its own central collection, never somewhere
  external.
- Document view: one field component (`AnyField`) chooses the input by the schema only, a value that does not fit goes
  to the JSON editor. Recursion always goes through it.
- Document view: a field reports its complete new value upwards, the parent only replaces it. The document details
  save only the changed field.
- Document view: the helper id `__id` stays, the Svelte animations need it.
- Document view: nesting must not break the layout.
- Not planned, FireCMS features Fl-CMS does not need: `hideFromCollection`, `disabled`, `clearable`,
  `previewProperties`, `spreadChildren`, `pickOnlySomeKeys`, `expanded`. To discuss: the same for
  `storage.acceptedFiles`, `storage.maxSize`, `storage.fileName`, `storage.metadata`, `previewAsTag`, `email`, `mode` of
  `date` and `disabled` of enum values.
- Idea, not decided: further settings (e.g. users, `__user`) as special collections beside or within the schema.
