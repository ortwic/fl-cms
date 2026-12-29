# Concept: user management and roles

Status: draft, to be agreed. Not implemented beyond listing users and assigning roles.

## Goals

- Manage roles in the app.
- Get the first admin without `scripts/set-admin.mjs` (chicken and egg).
- Enable user management per project (feature flag), so nobody causes costs unintentionally.

## Where the functions run

The functions are deployed into a Firebase project and manage the users of exactly that project. The app calls the
functions of the project of the selected config.

- Someone who uses Fl-CMS with their own project needs their own deployment (Blaze plan) and pays for it themselves.
- Costs for the owner arise only in projects he deploys to. Anyone can send requests to a callable function; they are
  rejected without the role, but still count as invocations.

## Feature flag

An allow list of project IDs: the menu entry and the calls exist only for listed projects. The emulator is always
enabled. It controls what the app shows, it is **not** a protection against costs or access.

Open: where the list lives.

- Build variable (e.g. `VITE_USER_MANAGEMENT_PROJECTS`): simple, a change needs a new build. Proposed for now.
- Setting per project in the app: no build needed, everybody can switch it on for their own project.

## Cost protection

- Deploy the functions only to projects which need them.
- Limit `maxInstances`.
- Set a budget for Cloud Functions. A budget alert only informs; a spend cap budget pauses the service
  ([budget alerts](https://firebase.google.com/docs/projects/billing/budget-alerts)).
- Optional later: App Check, to reject calls which do not come from the app.

## First admin

A callable function `claimFirstAdmin`: if no user of the project has the role `admin`, the caller gets it.

- The app calls it on login when the user has no role, then refreshes the token.
- It also works for projects which already have users, unlike a trigger on user creation.
- Risk: after the deployment, whoever logs in first becomes admin, and the sign-in with Google is open to everybody.
  Log in right after deploying, or restrict it to an e-mail address given at deployment.

## Roles

| Role | Content and media | Schema | Users |
|---|---|---|---|
| `admin` | write | write | manage |
| `editor` | write | read | - |
| none (guest) | read | read | - |

`editor` can be assigned already, but has no effect yet:

- Security rules: `__schema` writable by `admin` only, everything else also by `editor`.
- Login: the app accepts only the one role of the config (`customEditRole`).
- UI: hide schema editing for editors.

## Open: the script

Without deployed functions (no Blaze plan, project not listed) the script is the only way to set the admin role, and
the security rules require it for writing. Proposal: remove it from the normal setup, keep it as fallback for projects
without functions.

## Steps

1. Feature flag (effort S)
2. First admin (effort M)
3. Editor role: rules, login, UI (effort M)
