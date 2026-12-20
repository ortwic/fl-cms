## Roadmap of features

Overview of the features and a short history. This is not a working document: open work items are in `AGENTS.md`.

### MVP
- [x] Init sveltekit project
- [x] Manage custom firebase configs (localstorage)
- [x] Firestore access
- [x] Manage collections in overall schema 
  - [x] Easy creation of subcollection
- [ ] Manage properties of collections 
  - [x] Load templates
  - [x] JSON support as MVP
  - [ ] GUI for managing properties (see strand A)
- [x] Edit contents
  - [x] Integration of Markdown editor
  - [x] Breadcrumb for better navigation
  - [x] Other UI-Components for better UX
- [x] Manage storage contents
- [x] Emulator support for testing
- [x] Svelte 5 Migration
- [ ] Bugfixing and refactorings (open items: `AGENTS.md`)
- [ ] Maybe SvelteKit... (see strand B)

### Strand A: schema configurator

Configure the schema (collections and their properties) comfortably, step by step instead of one big project. The YAML
code editor stays the base. The schema follows the FireCMS data model (see its documentation); FireCMS features that
are not needed (e.g. mandatory fields) are left out on purpose.

Prerequisite: a stable order of the schema elements (`#16` in `AGENTS.md`).

- [ ] K1: Insert the template snippet of a new element (text field, selection list with fixed values) at the cursor
  position of the YAML editor, through a dialog (concept: `docs/schema/property-snippets.md`)
- [ ] K2: Validate YAML and schema after inserting, show errors inline
- [ ] K3: Autocomplete for keys and `dataType`
- [ ] K4: Optional, form view based on the same snippets

### Strand B: user management and interop

Today only a script sets the admin role.

- [ ] U1: Manage users and roles in the app
- [ ] U2: Connect with firebase and retrieve project configs
- [ ] U3: Use custom auth claims to get access to foreign projects
  - [Custom Claims](https://firebase.google.com/docs/auth/admin/custom-claims)
  - [Custom Tokens](https://firebase.google.com/docs/auth/admin/create-custom-tokens)

Open questions:

- Custom claims are set with the Admin SDK, which belongs on a trusted server (to be checked in the linked docs). Is a
  SPA enough, or is SvelteKit or something like Cloud Functions needed?
- Where are the user data persisted? Idea: a special collection beside the schema (e.g. `__user`).
- Fixed: the schema (`__schema`) stays in the Firestore it is used for.
