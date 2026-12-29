# Contributing

Thanks for taking an interest in Focus Sessions. Bug reports, ideas and code are all welcome.

## Report a bug or suggest something

[Open an issue](https://github.com/GodzillaJim/focus-sessions/issues/new/choose). For a bug, the
quickest way is _Report a problem_, at the bottom of the app's _Settings_: it fills in the versions and opens
the folder with the log file.

Found a **security problem**? Please don't describe it in an issue. [SECURITY.md](SECURITY.md) says
what to do.

## Before you write code

- **For anything bigger than a small fix, open an issue first**, so you don't spend time on something
  that won't fit. The [roadmap](ROADMAP.md) shows what is planned.
- **Know what the app is for.** It is a calm timer for Windows that keeps everything on the person's
  computer. Accounts, tracking, scores and nagging don't fit. [PRODUCT.md](PRODUCT.md) says more.

## Set up

You need Windows 10 or later and Node.js 22.

```bash
git clone https://github.com/GodzillaJim/focus-sessions.git
cd focus-sessions
npm ci
npm run dev
```

**A copy run from source opens the same data as an installed one**, and won't start while the installed
one is running. To keep them apart, give it a folder of its own first:

```powershell
$env:FOCUS_USER_DATA_DIR = "$env:TEMP\focus-dev"; npm run dev
```

[development.md](docs/development.md) covers the scripts, logs and project structure. To find your way
around the code, read [architecture.md](docs/architecture.md).

## Make a change

1. **Branch from `main`.**
2. **Write the test with the change.** For a bug, start with a test that shows it.
   [testing.md](docs/testing.md) says which kind goes where.
3. **Run `npm run check`.** It runs the types, lint, formatting, unused code, all tests and the build.
   There is no hosted CI, so this is the only check there is, and it must pass.
4. **Open a pull request.** Say what changes for the person using the app, and add `Closes #N` if there
   is an issue. If the change is on the roadmap, tick its box.

Some kinds of change have steps of their own:

- [a database change](docs/data-model.md#changing-the-schema)
- [a new call between the processes](docs/ipc.md#adding-a-channel)
- [anything on screen](docs/accessibility.md#when-adding-ui)
- a decision that is hard to undo: add a [decision record](docs/adr/README.md)

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org), and a hook checks them:

```
feat: keep a history of timer runs
fix: say long sessions in hours
docs: explain how long data is kept
```

Start the description in lower case. Pull requests are squashed into one commit that uses the pull
request's title, so give the title the same form. The changelog and version numbers come from these.

## Style

- **Code:** ESLint and Prettier decide, and a hook runs them on what you commit. `any` and
  `console.*` are errors; log with `createLogger`.
- **Words in the app:** short, kind and specific. Say what happened and what to do next.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). Your contribution is released
under the project's [MIT license](LICENSE).
