# Project selection (#I7)

Approved concept. Nothing of it is built except the feasibility check.

## Decided

- Signing in with Google is the primary way. The manual config stays as a fallback (also for the emulator).
- Everything is automated, the user does nothing by hand in a configured project.
- A central function in the new project `lightercms` signs the user in to the selected project. Nothing is deployed there.

## Verified

`scripts/check-delegated-login.ts`: a service account of the LighterCMS project (tested with `firelighter-cms`) with the role Service Account Token
Creator on the Admin SDK account of another project signs a custom token there without any key, and the sign in
with it succeeds.

## Flow

1. "Sign in with Google" in the project settings, with the scope `cloud-platform`.
2. The function lists the Firebase projects of the user.
3. On selection the function `connectProject`
   - writes the IAM policy of the Admin SDK account with the role above for the backend account, on every call, even
     without a change: Google rejects a user who may not do it (`testIamPermissions` is not meant for authorization),
   - reads the web app config, creating a web app if there is none,
   - adds `lightercms.web.app` and `ltbetacms.web.app` to the authorized domains, a failure is shown as a warning,
   - returns the config.
4. The app saves the configs like manual ones and then, without waiting, asks the function `createProjectToken` for
   the first project. It writes the IAM policy in the same way, and
   - takes the uid of the user with the same e-mail in the project, creating the user if there is none,
   - returns a custom token with the claims `role: admin` and `owner: true`.
5. The app signs in with `signInWithCustomToken`. A new role takes some minutes to be effective, a failed sign in
   does not remove the project.

The Google token of the user is passed per request and never stored or logged. Reading and changing the selected
project uses this token, the backend account only signs.

## Config

- `apiKey`, `authDomain`, `projectId`, `appId`: web app config of the Firebase Management API.
- `storageBucket`: list of buckets of the Cloud Storage for Firebase API, the field in the web app config is
  deprecated. Missing if the project has no bucket.
- `databaseURL`: not needed, the app only uses it for the emulator.

## Structure

- `functions/`: TypeScript, pnpm, deployed to `lightercms` only.
- UI in the existing "Project settings" section, no new page.

## Access to the function

No list of e-mail addresses: anyone signed in with Google may call it, the permission check limits them to their own
projects. Costs are limited by `maxInstances`, a budget alert only warns.

## Limits

- A project without Firebase Authentication: enabling it through the API
  (`identityPlatform:initializeAuth`) needs billing in that project. Such a project is shown with a hint.
- One-time setup of `lightercms` itself (deploy, backend account) is not part of the automation.

## To verify

- Step 3 against Google, and whether APIs have to be enabled in the selected project.
- Whether Google requires a verification of the app for the scope.

## Claims

The rules accept `role == "admin"` for writing, so they stay unchanged. `owner` marks a user who may set the IAM
policy of the project, not the first user of it.

## Setup of lightercms

Once, in Cloud Shell with Node 22, `pnpm` and the Firebase CLI. Requires Blaze.

    gcloud services enable firebase.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
        identitytoolkit.googleapis.com firebasestorage.googleapis.com --project=lightercms
    gcloud iam service-accounts create lightercms-backend --project=lightercms
    pnpm --dir functions install
    firebase deploy -P lightercms --only functions

The beta hosting site is created once with `firebase hosting:sites:create ltbetacms -P lightercms`.
