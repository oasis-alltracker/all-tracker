# Screenshot tests

Real screens of the Oasis mobile app, captured from the code on every pull
request and compared with main. Nothing here changes the app: the harness is
copied into a CI checkout or a throwaway copy at build time.

## What runs on GitHub

`.github/workflows/screenshots.yml` runs when a pull request touches
`mobile-app/`, this folder or the workflow.

1. `build-web.sh` builds the app for the web with `harness/` as its entry
   point. It adds Expo's web packages (react-dom, react-native-web,
   @expo/metro-runtime) in the CI checkout only, points the backend address at
   a dead local port, and leaves the FatSecret keys out.
2. `capture.mjs` serves that build on 127.0.0.1 and captures each screen with
   Playwright's Chromium at 390 x 844, 3x. Every request that isn't to that
   local server is blocked. The clock, time zone and locale are fixed.
3. `fetch-baseline.sh` downloads the newest screens saved from main.
4. `compare.mjs` reports each screen as changed, new, removed or unchanged.

The result shows in the job summary and in one PR comment that updates on each
push (a comment is only added once something differs from main). The run's
`screenshots-pr-<number>` artifact holds `current/` (every screen) and
`report/changed/` (before, after and differences side by side for each changed
screen).

Changed screens never fail the check, because changes are often on purpose.
A broken build or a capture step that can't find a button does fail it.

When a pull request merges, the same workflow runs on main and saves the
screens as the `screenshots-main` artifact that later pull requests compare
with. It also runs every Monday so those screens never expire, and you can run
it by hand from the Actions tab.

## Getting the screens

    gh run download --name screenshots-pr-<number> --dir screens   # a PR's screens
    gh run download --name screenshots-main --dir main-screens     # main's latest

## Running it on your computer

Needs Node 20 or newer and Yarn 1.

    screenshot-tests/run-local.sh                       # screens go in screenshot-tests/output/current
    BASELINE=main-screens screenshot-tests/run-local.sh # also compare with main's screens
    SEASONS=restoring screenshot-tests/run-local.sh     # just one season's onboarding

It copies `mobile-app/` (uncommitted changes included, `.env` files left out)
to a temporary folder and builds there, so your checkout isn't changed. The
first run downloads Playwright's Chromium.

Screens rendered on a Mac won't match the Linux screens from GitHub pixel for
pixel (fonts render a little differently), so compare a local run with another
local run, or with GitHub's own screens only by eye.

## What it captures

- `gallery-00-full`: the design system gallery (src/dev/DesignGallery.js).
- `onboarding-common-*`: Welcome, Name and Season before a pick.
- `onboarding-<season>-NN-<step>`: each setup step as it first appears, then
  after sample answers, for all five seasons.
- `onboarding-<season>-NN-closing`: the closing screen. The real flow only
  reaches it after saving to the backend, which is blocked, so the harness
  renders ClosingStep with the counts the run entered.

The run stops before the last setup step's button, because that button saves.

## Adding a screen

Add a `view=` case to `harness/index.js` that renders the screen inside the
same providers, then a block in `capture.mjs` that opens `?view=<name>`, clicks
through it and calls `shot()`. Screens that load data show their empty or error
state, since outside requests are blocked; give them sample props in the
harness instead of letting them call the backend.

`MAX_DIFF_PIXELS` (default 100) sets how many pixels may differ before a
screen counts as changed.
