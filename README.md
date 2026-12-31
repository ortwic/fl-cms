# <img src="public/icon.svg" alt="" height="32" align="top"> LighterCMS

A lean headless CMS for [Firebase](https://firebase.google.com/), similar to [FireCMS](https://firecms.co). It runs in
the browser, works directly on your Firestore and Storage and is built with Svelte instead of React.

**Demo:** [lightercms.web.app](https://lightercms.web.app) | Beta: [ltbetacms.web.app](https://ltbetacms.web.app)

![preview](docs/images/fl-cms_index.png)

## Features

- Edit documents, including nested subcollections
- Schema generated from your existing documents, editable as YAML
- Markdown content editor
- Media management for Firebase Storage
- Import and export of your data
- Installable as an app (PWA)
- Emulator support for local testing

## Connect your project

Open the settings and either

- **Connect with Google** and select a project. This changes your project: the LighterCMS backend gets the permission
  to sign you in there (IAM), a web app is created if there is none and the LighterCMS domains are authorized.
- or paste the web app config of your project. It is stored in your browser only. Enable Google sign-in and add the
  domain of LighterCMS to the authorized domains of Firebase Authentication.

The schema is stored in your Firestore, in the collection `__schema`.

## Security

Access to your data is controlled by the Security Rules of your project, LighterCMS does not manage them. The rules in
`firebase/` belong to the development of LighterCMS and allow public read access: **do not deploy them to your
project**.

## Run it locally

Requires [pnpm](https://pnpm.io/).

```bash
git clone https://github.com/ortwic/fl-cms.git
cd fl-cms
pnpm install
pnpm dev
```

Open http://localhost:5000. To try it without real data, start the Firebase emulators with `pnpm fbem` (requires the
Firebase CLI and Java).

## Limitations

- No user and role management
- Validation rules of the schema have no effect
- Only a part of the FireCMS features, see [differences](docs/concepts/schema/schema-editor.md)

## Contributing

Issues and pull requests are welcome, see [contributing](docs/shared/contributing.md) and the
[style guide](docs/shared/style-guide.md). Planned work: [backlog](docs/dev/backlog.md),
[roadmap](docs/ROADMAP.md).

## License

[BSD 3-Clause](LICENSE.md)
