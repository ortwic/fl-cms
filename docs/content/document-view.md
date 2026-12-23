# Document view: open items

Gaps and bugs of the document view (form and content blocks). The next iteration after the first implementation,
further ones will probably follow. Items are discussed and decided one by one. The collection view is not part of this
list (`#C10` in [AGENTS.md](../../AGENTS.md#open-items)).

The groups say how much an item gets in the way when creating content. Priority and effort follow
[AGENTS.md](../../AGENTS.md#open-items) and do not have to match the group: a cheap fix can rank higher than its group
suggests. Each item: `#n | priority | effort | next step`. A trailing `?` means the effort is not yet confirmed.

The JSON editor is a deliberate fallback for types without their own input.

## Blocks content creation

**#1 | A | M? | D: A missing field cannot be filled**\
Older documents do not have a property that was added to the schema later. A map shows "Missing data node", a list or
block set loads endlessly.
Proposal: a missing field looks like an empty one and is saved only when something is entered.

**#4 | A | S? | F: Key-value maps inside lists and block sets**\
Instead of the entries there are two empty fields "key" and "value".

**#6 | A | M? | F: Dates as a block or list item**\
They cannot be edited, and a new date block cannot be removed.

## Annoying, but there is a way around

**#3 | B | S? | F: Dates in the form**\
Shown in UTC instead of local time and saved as text.

**#7 | B | M? | D: Locked fields can still be changed**\
To discuss: one meaning of "locked" is enough. Does `editable` or `readOnly` stay?

**#8 | B | M? | F: Fixed choices (`enumValues`)**\
A free text field inside lists and blocks, no effect on numbers.

**#11 | B | S? | F: `multiline` in the detail fields**\
Works in content blocks only. Way around: `markdown`.

## Depends on what is needed

**#9 | B | L? | D: Video, audio and other files**\
No selection and no preview, the upload accepts images only.
To discuss: which file types are needed?

## Can live with it

**#2 | B | S? | F: Numbers are saved as text**\
Not visible while editing, but other apps sort, calculate and filter such values wrongly. How much this matters depends
on the project.

**#5 | B | S? | F: Numbers and booleans in lists and blocks**\
Only the JSON editor. Rarely needed so far.

**#10 | C | M? | E: URLs**\
No preview and no link to open them.

**#12 | C | S? | F: `autoValue: on_update`**\
The value is not set again when a document is changed.

**#13 | C | S? | F: `defaultValue`**\
Not used for new blocks and list items.

**#14 | C | L? | E: `validation`**\
`required`, `unique` etc. have no effect.

**#15 | C | L? | D: References**\
No selection, only the JSON editor.

**#18 | C | S? | E: Help texts**\
`description` and `longDescription` are not shown.

## Not planned

FireCMS features that Fl-CMS does not need: `hideFromCollection`, `disabled`, `clearable`, `previewProperties`,
`spreadChildren`, `pickOnlySomeKeys`, `expanded`.

To discuss: the same for `storage.acceptedFiles`, `storage.maxSize`, `storage.fileName`, `storage.metadata`,
`previewAsTag`, `email`, `mode` of `date` and `disabled` of enum values.
