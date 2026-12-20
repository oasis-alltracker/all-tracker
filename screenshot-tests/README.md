# Screenshot tests

Real screens of the Oasis mobile app, captured from the code on every pull
request and compared with the goldens committed in `goldens/`. Nothing here changes the app: the harness is
copied into a CI checkout or a throwaway copy at build time.

## What runs on GitHub

`.github/workflows/screenshots.yml` runs when a pull request touches
`mobile-app/`, this folder or the workflow, and on main after a merge.

1. `build-web.sh` builds the app for the web with `harness/` as its entry
   point. It adds Expo's web packages (react-dom, react-native-web,
   @expo/metro-runtime) in the CI checkout only, points the backend address at
   a dead local port, and leaves the FatSecret keys out.
2. `capture.mjs` serves that build on 127.0.0.1 and captures each screen with
   Playwright's Chromium at 390 x 844, 3x. Every request that isn't to that
   local server is blocked. The clock, time zone, locale and Math.random are
   fixed, so the same code gives the same pixels on every run.
3. `compare.mjs` compares each screen with its golden in `goldens/` and reports
   it as changed, new, removed or unchanged.

If any screen differs, the check fails and the PR gets one comment (updated on
each push) listing the screens. The run's `screenshots-pr-<number>` artifact
holds `current/` (every screen) and `report/changed/` (golden, new and
differences side by side for each changed screen).

## Updating the goldens

When a screen changed on purpose, add the **update-screenshots** label to the
PR. The workflow captures the screens from the PR's branch, commits them to
`goldens/`, and takes the label off. The old and new images then show in the
PR's Files changed view, so they're reviewed with the code.

Goldens always come from GitHub's Linux machines. Screens rendered on a Mac
differ slightly (fonts), so don't commit goldens made locally.

Commits made by the workflow don't start new checks (a GitHub rule), so the
checks run again on the PR's next push.

## Getting the screens

The goldens in `goldens/` are the screens as of each commit, so the newest
screens of the app are always in main's `screenshot-tests/goldens/`. A run's
full set and the side-by-side images are in its artifact:

    gh run download --name screenshots-pr-<number> --dir screens

## Running it on your computer

Needs Node 20 or newer and Yarn 1.

    screenshot-tests/run-local.sh                       # screens go in screenshot-tests/output/current
    BASELINE=<folder> screenshot-tests/run-local.sh     # also compare with an earlier local run
    SEASONS=restoring screenshot-tests/run-local.sh     # just one season's onboarding

It copies `mobile-app/` (uncommitted changes included, `.env` files left out)
to a temporary folder and builds there, so your checkout isn't changed. The
first run downloads Playwright's Chromium.

Screens rendered on a Mac won't match the goldens pixel for pixel (fonts
render a little differently), so compare a local run with another local run,
or with the goldens only by eye.

## What it captures

- `gallery-00-full`: the design system gallery (src/dev/DesignGallery.js).
- `onboarding-common-*`: Welcome, Name and Season before a pick.
- `onboarding-<season>-NN-<step>`: each setup step as it first appears, then
  after sample answers, for all five seasons.
- `onboarding-<season>-NN-closing`: the closing screen. The real flow only
  reaches it after saving to the backend, which is blocked, so the harness
  renders ClosingStep with the counts the run entered.
- `home-<season>`: the home screen with sample habits and tasks;
  `home-<season>-empty` with none. Building also has `-intention`, `-ticked`
  (a task just ticked), `-done` (food, movement and journal logged) and `-menu`.

The run stops before the last setup step's button, because that button saves.

## Adding a screen

Add a `view=` case to `harness/index.js` that renders the screen inside the
same providers, then a block in `capture.mjs` that opens `?view=<name>`, clicks
through it and calls `shot()`. Screens that load data show their empty or error
state, since outside requests are blocked; give them sample props in the
harness instead of letting them call the backend.

`MAX_DIFF_PIXELS` (default 100) sets how many pixels may differ before a
screen counts as changed.
