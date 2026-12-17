# Better Static Sites

A standard library of common tools and components you might need to build a nice static site.

Does this suite contain the best tools around? I can't answer that question. But they're certainly _better_ than something.

## This repo

This repo holds both the `astro-better-*` packages and the documentation site for them.
All library packages live under `lib/`, each in its own subdirectory named after the
corresponding docs page (e.g. `lib/mermaid/`, `lib/refs/`). The docs site at the root
is built with Astro using the packages it documents.

Most `lib/` subdirectories contain one package, but some hold more than one — when a
basic package is paired with an advanced one (e.g. `lib/code-blocks/` contains both
`astro-better-code-blocks` and `astro-better-code-snippet-extractor`).

## Local development

To install dependencies (including those published from the top-level `astro-better-*` folders):

```shell-session
npm install
```

To run an Astro dev server:

```shell-session
npm run dev
```

To work against your local changes to a package instead of the published version, point the
dependency at the directory (`"astro-better-refs": "file:./lib/refs"`) or use
`npm link`. But don't commit the local reference!

## Build

```shell-session
npm run build
```

Output goes to `dist/`. The `astro-better-gen-markdown-pages` integration also writes `.md`
companion files and `dist/llms.txt` at build time.

## Screenshots

Screenshots are generated with Playwright via a separate npm install in `screenshots/`
to keep browser binaries out of the main `node_modules`.

### One-time setup

```shell-session
cd screenshots
npm install
```

The CLI runs WebKit in a pinned Playwright container, so you need Docker but no local
browser install.

### Generate Screenshots

Run from the repo root to first build the site, then start the Docker
container defined in `screenshots/docker-compose.yml`, then capture every `<Screenshot>`
declared in `src/`, and write PNGs to `public/img/screenshots/`:

```shell-session
npm run screenshots
```

Commit the generated PNGs. Regular docs builds read them from disk, no Playwright
or Docker involved.

### Checking for drift

`scripts/refresh-screenshots.sh` regenerates every screenshot and compares it to the
committed version pixel by pixel, so PNG encoding noise or a stray antialiased pixel does
not read as a real change. Anything at least 97% identical and the same size is reverted to
the committed file, leaving only meaningful changes in the working tree.

```shell-session
scripts/refresh-screenshots.sh                   # regenerate and compare
scripts/refresh-screenshots.sh --compare-only    # compare what is already on disk
scripts/refresh-screenshots.sh --threshold 0.005 # stricter tolerance
```

It exits 0 when nothing meaningful changed and 2 when there is something to review, and
writes a diff image per failing comparison to `.screenshot-diffs/`. To compare two
directories directly, call `scripts/compare-screenshots.mjs --help`.

A GitHub Action (`.github/workflows/update-screenshots.yml`) runs the script every Monday
and opens a PR with the screenshots that changed beyond the tolerance. The CLI captures in a
pinned Linux browser container, so a local run and the Action produce the same images.

## Accessibility

`a11y/check.mjs` checks every page in `dist/` against WCAG 2.2 A and AA with axe-core,
in light and dark mode at desktop and phone widths. Like the screenshots, the check has its
own npm install in `a11y/`, so the site build never installs Playwright:

```shell-session
cd a11y
npm install
npx playwright install chromium
cd ..
npm run build
npm run a11y
```

To check some pages or modes, pass paths and `--modes`:

```shell-session
npm run a11y -- /content/details --modes light-desktop,dark-phone
```

A GitHub Action (`.github/workflows/check-accessibility.yml`) runs the check on every PR
and uploads the JSON report.

## Releasing

Two jobs run on merge to `main`. Both are thin wrappers around a script in `scripts/`, so
anything they do can be run by hand if Actions is down or out of credits.

### Secrets

| Secret | Used by | Needs |
|---|---|---|
| `MIRROR_REPO_TOKEN` | `mirror-packages.yml` | GitHub token with `contents: write` on the sixteen `nathan-contino/*` target repos |

### Publishing to npm

`.github/workflows/publish-npm.yml` runs `scripts/publish-packages.mjs` to publish every package whose version isn't on npm yet. The workflow authenticates with npm trusted publishing, so the workflow needs no token secret. Each package must list this repository and `publish-npm.yml` as a trusted publisher on npmjs.com.

npm only accepts a trusted publisher for a package that already exists, so the workflow can't publish a new package. To add a new package:

1. Log in to npm locally with `npm login`.
1. From the package's folder in `lib/`, publish the first version with `npm publish --access public`.
1. On npmjs.com, open the package's **Settings** tab, and under **Trusted publishing**, add this repository with the workflow filename `publish-npm.yml`.

After that, the workflow publishes every new version of the package on push to `main`.

### Mirroring to the standalone repos

`.github/workflows/mirror-packages.yml` runs `scripts/mirror-packages.mjs` to publish to the original library repos.

## Deployment

The site deploys to GitHub Pages automatically on every push to `main` via
`.github/workflows/deploy.yml`.
