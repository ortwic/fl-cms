# Project selection (#I7)

Approved concept. Nothing of it is built except the feasibility check.

## Decided

- Signing in with Google is the primary way. The manual config stays as a fallback (also for the emulator).
- Everything is automated, the user does nothing by hand in a configured project.
- A central function in the new project `lighter-cms` signs the user in to the selected project. Nothing is deployed there.

## Verified

`scripts/check-delegated-login.ts`: a service account of the Lighter CMS project (tested with `firelighter-cms`) with the role Service Account Token
Creator on the Admin SDK account of another project signs a custom token there without any key, and the sign in
with it succeeds.

## Flow

1. "Sign in with Google" in the project settings, with the scope `cloud-platform`.
2. The function lists the Firebase projects of the user.
3. On selection the function
   - checks that the user may set the IAM policy of the Admin SDK account (`testIamPermissions`), on every call,
   - grants the backend account the role above, if missing,
   - reads the web app config, creating a web app if there is none,
   - takes the uid of the user with the same e-mail in the project, creating the user if there is none,
   - returns the config and a custom token with the claims `role: admin` and `owner: true`.
4. The app saves the config like a manual one and signs in with `signInWithCustomToken`.

The Google token of the user is passed per request and never stored or logged. Reading and changing the selected
project uses this token, the backend account only signs.

## Config

- `apiKey`, `authDomain`, `projectId`, `appId`: web app config of the Firebase Management API.
- `storageBucket`: list of buckets of the Cloud Storage for Firebase API, the field in the web app config is
  deprecated. Missing if the project has no bucket.
- `databaseURL`: not needed, the app only uses it for the emulator.

## Structure

- `functions/`: TypeScript, pnpm, deployed to `lighter-cms` only.
- UI in the existing "Project settings" section, no new page.

## Access to the function

No list of e-mail addresses: anyone signed in with Google may call it, the permission check limits them to their own
projects. Costs are limited by `maxInstances`, a budget alert only warns.

## Limits

- A project without Firebase Authentication: enabling it through the API
  (`identityPlatform:initializeAuth`) needs billing in that project. Such a project is shown with a hint.
- One-time setup of `lighter-cms` itself (deploy, backend account) is not part of the automation.

## To verify

- Every step of 3 except the token, and that the APIs they need can be enabled automatically.
- Whether Google requires a verification of the app for the scope.

## Claims

The rules accept `role == "admin"` for writing, so they stay unchanged. `owner` marks a user who may set the IAM
policy of the project, not the first user of it.

## Setup of lighter-cms

Once, in Cloud Shell with Node 22, `pnpm` and the Firebase CLI. Requires Blaze.

    gcloud services enable firebase.googleapis.com --project=lighter-cms
    gcloud iam service-accounts create lighter-cms-backend --project=lighter-cms
    pnpm --dir functions install
    firebase deploy -P lighter-cms --only functions

The beta hosting site is created once with `firebase hosting:sites:create lighter-cms-beta -P lighter-cms`.
