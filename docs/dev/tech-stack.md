# Tech stack

Specifics of this project, on top of the [style guide](../shared/style-guide.md) and the rules for
[Svelte](../shared/tech-stack/svelte.md), [RxJS](../shared/tech-stack/rxjs.md), [Firebase](../shared/tech-stack/firebase.md) and
[Vitest](../shared/tech-stack/vitest.md).

## Project

- Folders by type (`components/`, `stores/`, `utils/`).

## Svelte

- `bytemd` in `MarkdownEditor.svelte` only offers `on:change`, the exception to callback props.
- `preventDefault` through `lib/utils/event.helper.ts`.
- Error messages are shown with `showError`.

## RxJS

- `currentStorage$` deliberately uses `refCount: true`.

## Checks

    pnpm install          # also after applying a patch that touches a package.json
    pnpm test:once        # needs the Firestore emulator
    pnpm vite build
    pnpm check

A successful build proves nothing about runtime behaviour.

## Setup of the lightercms project

Once, in Cloud Shell with Node 22, `pnpm` and the Firebase CLI. Requires the Blaze plan.

    gcloud services enable firebase.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
        identitytoolkit.googleapis.com firebasestorage.googleapis.com --project=lightercms
    gcloud iam service-accounts create lightercms-backend --project=lightercms
    pnpm --dir functions install
    firebase deploy -P lightercms --only functions
