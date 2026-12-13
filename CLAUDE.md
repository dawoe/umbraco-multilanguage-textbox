# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

`Our.Umbraco.MultilanguageTextbox` is an Umbraco 19 (.NET 11) package: a property editor that shows one text field
per language of the site. The editor stores one JSON array of `{ "culture": "...", "text": "..." }` for all
languages (the property itself is invariant). Views read it through a value converter that returns the `string` of
the language being viewed, as stored (`""` when that language has no entry or no text, no fallback). `HasValue()`
answers for that language too and treats text of only spaces as no value (while `Value<string>()` returns those
spaces as stored). The Delivery API returns the string for the `Accept-Language` culture, or `null` when that culture has
no text. Three NuGet packages come out of this repository: `Our.Umbraco.MultilanguageTextbox` (entry, depends on the
other two), `.Core` and `.UI`. **A behaviour change updates the docs in the same change.**

Stable public contracts; do not change them without a spec:

- The package IDs, assembly names and root namespaces, in this casing: `Our.Umbraco.MultilanguageTextbox`,
  `Our.Umbraco.MultilanguageTextbox.Core`, `Our.Umbraco.MultilanguageTextbox.UI` (the slnx and `Product` are spelled
  `MultiLanguageTextbox`; leave them). All three stay packable; everything else is `IsPackable=false`.
- The stored value shape above.
- The aliases: data editor and property editor UI `Our.Umbraco.MultilanguageTextbox`, schema `Umbraco.Plain.Json`,
  configuration keys `isMandatoryLanguageRequired` and `useTextArea`, and the `App_Plugins/multilanguagetextbox`
  folder name.
- Two kinds of data type must keep working everywhere they are tested: **new** (`EditorAlias` `Umbraco.Plain.Json`,
  `EditorUiAlias` `Our.Umbraco.MultilanguageTextbox`) and **upgraded from Umbraco 13** (`EditorAlias` and
  `EditorUiAlias` both `Our.Umbraco.MultilanguageTextbox`). The value converter keys on `EditorUiAlias`; the
  server-side `MultiLanguageTextboxDataEditor` exists for the upgraded kind.
- The public C# surface: no removed or changed public members (additive constructors are fine; keep the old one).

Specs and plans (`docs/superpowers/`, internal, not public documentation):

- Spec: `docs/superpowers/specs/2026-12-12-solution-restructure-design.md` (solution restructure, tests, pipelines,
  client clean-up and docs)
- Plan: `docs/superpowers/plans/2026-12-12-solution-restructure.md`
- Package baseline: `docs/superpowers/plans/2026-12-12-package-baseline.txt` (the three packages' IDs, version and
  dependencies from before the restructure)
- Spec and plan for Umbraco 19 support (the `v18/*` cut-off, net11.0, `Website-V19`):
  `docs/superpowers/specs/2026-12-13-umbraco-19-support-design.md`, `docs/superpowers/plans/2026-12-13-umbraco-19-support.md`

The restructure landed as five stacked pull requests into `develop` (layout and pipelines; unit and integration
tests; Vitest and E2E; client improvements; docs). The spec and plan record why things are the way they are.

Branches:

- `develop` is the default and integration branch for the newest Umbraco major (now 19). `master` is the release
  branch. Feature branches are named `feature/<slug>` and branch off `develop`.
- The older lines live on `v18/develop` (Umbraco 18, package 18.x, released from `v18/master`), `v17/develop`
  (Umbraco 17, package 17.x) and `v13/develop` (Umbraco 13, package 13.x);
  older `v2`, `v10`, `v11` and `v12` branches exist on the remote. Fixes are cherry-picked between the lines where
  they apply.
- Beta: a push to `develop` runs `beta-release.yml` and publishes to MyGet (feed `dawoe-umbraco`, secret
  `MYGET_API_KEY`, version suffix `beta-<run number>`). Release: a `workflow_dispatch` of `release.yml` on `master`
  publishes to nuget.org with trusted publishing: `NuGet/login` exchanges the job's GitHub OIDC token for a
  short-lived API key. It needs the nuget.org Trusted Publishing policy (owner `dawoe`, repository
  `umbraco-multilanguage-textbox`, workflow file `release.yml`) and the secret `NUGET_USER` (the nuget.org profile
  name), both set up by Dave. There is no stored nuget.org API key; renaming `release.yml` breaks the policy.
- `pr-validation.yml` runs on pull requests to `develop`: documentation link check, client tests and build, .NET
  build and tests, pack and package check, then the E2E tests against the test site. Pushing a feature branch alone
  runs no workflow.

## Solution layout

- `src/Our.Umbraco.MultiLanguageTextbox.slnx`: the solution (slnx format; includes the test site)
- `src/Directory.Build.props`, `src/Directory.Packages.props`: shared build and package metadata (version, readme
  and icon packing, StyleCop settings) and central package management. `src/test/Directory.Build.props` imports the
  first and makes the test projects non-packable
- `src/code/Our.Umbraco.MultilanguageTextbox/`: entry package, references Core and UI
- `src/code/Our.Umbraco.MultilanguageTextbox.Core/`: the data editor (`MultiLanguageTextboxDataEditor` with its
  configuration editor), `MultiLanguageTextboxValueConverter` (`string`, `PropertyCacheLevel.None`, `IsValue` per
  culture, invalid JSON reads as `""` and logs a warning) and `Constants`
- `src/code/Our.Umbraco.MultilanguageTextbox.UI/`: Razor class library; its
  `wwwroot/App_Plugins/multilanguagetextbox` is the client build output (gitignored)
- `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/`: the backoffice client (TypeScript, Lit, Vite, Vitest).
  Pure logic with unit tests: `src/editor/value.ts` (parse, culture match case-insensitive, `toStoredValue`: nothing
  is stored when no language has text, mandatory languages). The element is `src/editor/editor.ts`
  (`multilanguage-textbox-editor-ui`: one field per language, read-only support, mandatory and mandatory-language
  validators); `src/editor/manifests.ts` registers it (`supportsReadOnly`, the two settings) and `src/lang/` holds
  the English and Dutch texts. The manifest is `public/umbraco-package.json`; its `version` and the entry point's
  `?v=` must equal `VersionPrefix`
- `src/test/Our.Umbraco.MultilanguageTextbox.Core.Tests/`: NUnit + Moq unit tests
- `src/test/Our.Umbraco.MultilanguageTextbox.Integration.Tests/`: Umbraco integration tests (boot on SQLite; both
  data type kinds, cultures, the Delivery API)
- `src/test/Our.Umbraco.MultilanguageTextbox.E2E/`: Playwright tests (`tests/frontend.spec.ts`,
  `tests/delivery-api.spec.ts`, `tests/data-type.spec.ts`, `tests/editor.spec.ts`) and `scripts/seed.ts`; not in
  the slnx
- `test-sites/Website-V19/`: the Umbraco 19 test site (Umbraco 19.0.0, the Clean starter kit 19.0.0-rc04, the only
  Clean release for 19 so far) with a committed scenario database, in the solution, never packed.
  `test-sites/Website-V18/` and `test-sites/Website-V17/` are committed in git but are not part of the solution (they
  are not built by CI; the 18 site lives on in `v18/develop`)
- `src/assets/readme.md`: the NuGet readme (packed as `readme.md`; uses absolute GitHub links because nuget.org renders
  it)
- `icon/icon.png`: the package icon. `images/`: the screenshots used by the README and the marketplace listing. Keep
  both where they are
- `docs/`: the public documentation (`docs/README.md` is the index); `docs/superpowers/` holds the internal specs and
  plans
- `.github/workflows/`: `pr-validation.yml`, `beta-release.yml`, `release.yml`. `.github/scripts/`:
  `check-package.ps1` (asserts the packed nupkgs are complete), `check-doc-links.ps1` (documentation links; its
  self-test is in `.github/scripts/tests/`) and `list-packages.ps1`
- `umbraco-marketplace.json`: Umbraco Marketplace listing (must stay valid JSON)

## Build and test

Every command below runs from the repository root, top to bottom (the `( cd ... )` subshells return to the root).

```bash
# Client. dotnet build does NOT build the client: run npm run build before dotnet build or pack,
# otherwise the packages and the test site get a stale (or no) App_Plugins output.
(cd src/code/Our.Umbraco.MultilanguageTextbox.UI.Client && npm ci && npm test && npm run build)
#   npm test = Vitest (vitest run); npm run build = tsc && vite build

# .NET (unit and integration tests); src/ holds the slnx
dotnet restore src
dotnet build src
dotnet test src

# Pack: after npm run build, WITHOUT --no-build (NETSDK1085 at solution level), then check the packages.
# Use an absolute output dir. Run check-package.ps1 with pwsh (Git Bash mangles /p: arguments).
dotnet pack src -c Release -o <absolute output dir>
pwsh .github/scripts/check-package.ps1 -PackageDirectory <absolute output dir>
```

Documentation checks (from the repo root, in pwsh; CI runs both in `pr-validation.yml`):

```bash
pwsh .github/scripts/tests/check-doc-links.tests.ps1   # self-test of the checker
pwsh .github/scripts/check-doc-links.ps1               # relative links, anchors, every page reachable from docs/README.md
```

The link checker covers `docs/**/*.md` (not `docs/superpowers`), `README.md` and `src/assets/readme.md`. Links resolve
case-sensitively. A new docs page must be linked from `docs/README.md`. Use absolute
`https://github.com/dawoe/umbraco-multilanguage-textbox/...` links in `src/assets/readme.md`, never relative ones.
Public docs do not link to `docs/superpowers/`.

## Test site

`test-sites/Website-V19/` has one launch profile, `Website-V19`, on `https://localhost:44350` (http `24709`),
`ASPNETCORE_ENVIRONMENT=Development`, database `umbraco/Data/Umbraco.sqlite.db`.

```bash
dotnet run --project test-sites/Website-V19 --launch-profile Website-V19
```

Backoffice: `https://localhost:44350/umbraco`. The login is the test site's unattended install user in
`test-sites/Website-V19/appsettings.Development.json` (the same values are in the E2E project's `.env.example`):
throwaway values for local databases only. Do not copy them into other files or docs, and never reuse them anywhere
real.

Wait for the site with `https://localhost:44350/umbraco/management/api/v1/server/status` and look for
`"serverStatus":"Run"`. A 200 alone is not enough: the site answers 200 while it is `"Upgrading"` (for example during
a package migration). CI waits the same way.

Manual checks happen through `/mltb-en/`, `/mltb-nl/` and `/mltb-fr/` (the same document under three cultures). The
Delivery API is enabled with public access, so
`https://localhost:44350/umbraco/delivery/api/v2/content/item/mltb-test` with an `Accept-Language` header needs no
key.

### E2E tests

```bash
# the site must be running (see above), with a client build from npm run build
# .env holds test-only values (UMBRACO_URL, UMBRACO_USER_LOGIN, UMBRACO_USER_PASSWORD); copy it once
(cd src/test/Our.Umbraco.MultilanguageTextbox.E2E && cp -n .env.example .env && npm ci && npx playwright install chromium)
(cd src/test/Our.Umbraco.MultilanguageTextbox.E2E && npm run test:e2e)   # also test:e2e:ui and test:e2e:debug
```

Local runs read `.env` (see `.env.example`); CI passes the same values as environment variables. Node 24 is required
(`engines` in the E2E `package.json`). Rules:

- No retries (`retries: 0`) and no fixed sleeps: wait with `expect`, `expect.poll`, `toPass` or `waitForResponse`.
  A Save waits for its PUT with an explicit `timeout` (15 s) and then asserts `response.ok()`, so a hung or failed
  save names itself instead of ending in the test timeout.
- The backoffice is web components with open shadow DOM. Playwright's CSS, text and role locators pierce it; XPath
  and `page.$eval` with `document.querySelector` do not. Elements are found by `data-mark` (configured as the test
  id attribute) or by structure, for example a language's field through its `uui-label` inside
  `multilanguage-textbox-editor-ui`.
- Tests only read the seeded data. Tests that change data create their own (`MLTB E2E ...`) and delete it in
  `afterEach`. Users are the exception: Umbraco 18 refuses to delete a user that has logged in, so `afterEach`
  disables the test user and the next run enables and reuses it. In a local database a disabled `MLTB E2E ...` user
  can linger until you restore the database.

## The scenario (committed database)

The database `test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db` is **committed** (`.gitattributes` marks
`*.sqlite.db` binary; `-wal` and `-shm` are gitignored). It holds the Clean starter kit content (published) plus the
scenario every E2E test relies on. The names are exact:

- Languages `en-US` (default, mandatory), `nl-NL` "Dutch (Netherlands)" (mandatory) and `fr-BE` "French (Belgium)"
  (not mandatory), no fallback languages.
- Data types (all `Umbraco.Plain.Json` + UI `Our.Umbraco.MultilanguageTextbox` unless noted):
  `Multilanguage Textbox` (no settings), `Multilanguage Textbox (text area)` (`useTextArea`),
  `Multilanguage Textbox (mandatory languages)` (`isMandatoryLanguageRequired`) and
  `Multilanguage Textbox (upgraded)` (editor and UI alias both `Our.Umbraco.MultilanguageTextbox`).
- Media type `mltbImage` ("MLTB Image") with `altText`; media `MLTB Image` with only Dutch alt text (`Alt NL`).
- Template and document type `mltbTestPage` ("MLTB Test Page", invariant, allowed at root) with the properties
  `title`, `intro` (text area), `requiredLanguages` (mandatory languages), `legacy` (upgraded), `empty`,
  `mandatoryText` (property mandatory) and `image` (Single Media Picker, `Umbraco.MediaPicker.Single`: in Umbraco 19
  the Media Picker, `Umbraco.MediaPicker3`, always picks several items).
- Published document `MLTB Test` at the root with the domains `/mltb-en` (en-US), `/mltb-nl` (nl-NL) and `/mltb-fr`
  (fr-BE). `title` is Hello / Hallo / Bonjour; `intro` only English; `requiredLanguages` and `legacy` English and
  Dutch; `empty` has no value; `mandatoryText` only English; `image` is `MLTB Image`. `scripts/seed.ts` has the exact
  values.
- The view `test-sites/Website-V19/Views/mltbTestPage.cshtml` renders every property as
  `<span id="<alias>" data-has-value="true|false">@(Model.Value<string>("<alias>"))</span>`, plus `#altText` from
  the picked media. Razor needs the `@( ... )` form: a plain `@Model.Value<string>(...)` reads `<string>` as an HTML
  tag and does not compile.

### Discarding runtime noise

Running the site changes the repository: the `.sqlite.db` (runtime rows) and `appsettings.json` (Umbraco appends an
`Imaging:HMACSecretKey`); Clean's package migration can also rewrite `Views/Author.cshtml`, `Views/master.cshtml`
and `Views/xMLSitemap.cshtml` (BOM and final newline only). Never commit these incidental changes. Restore them:

```bash
git checkout -- test-sites/Website-V19/appsettings.json test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db
git checkout -- test-sites/Website-V19/Views/Author.cshtml test-sites/Website-V19/Views/master.cshtml test-sites/Website-V19/Views/xMLSitemap.cshtml
rm -f test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db-wal test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db-shm
```

Delete the -wal and -shm files after the checkout: a stale WAL next to a restored database is replayed into it, so
the restored file would no longer be the committed one. Only commit the database deliberately (after a rebuild), and
`git add` it by exact path. Never run `git clean`: it deletes ignored local data (media, other test sites' data) that
git cannot restore.

### Rebuilding the scenario database

Needed after an Umbraco upgrade that the committed database cannot migrate by itself, or when the scenario changes.
(A pure Umbraco minor upgrade needs no rebuild: start the site and `UpgradeUnattended` migrates the database; then
discard the noise and commit the database deliberately.) From the repository root, with no site running:

1. Build the client: `(cd src/code/Our.Umbraco.MultilanguageTextbox.UI.Client && npm ci && npm run build)`.
2. Prepare the E2E project once: `(cd src/test/Our.Umbraco.MultilanguageTextbox.E2E && cp .env.example .env && npm ci && npx playwright install chromium)`.
3. Delete the database and the temp folder (leave `umbraco/Data/backup` alone if you have one):
   `rm -rf test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db* test-sites/Website-V19/umbraco/Data/TEMP`.
4. `dotnet build test-sites/Website-V19`, then start it:
   `dotnet run --no-build --project test-sites/Website-V19 --launch-profile Website-V19`.
   The unattended install creates the admin user and the Clean starter kit content.
5. Wait for `"serverStatus":"Run"` from `/umbraco/management/api/v1/server/status` (about 10 seconds; it says
   `"Upgrading"` first). Do not go on at a plain 200.
6. `(cd src/test/Our.Umbraco.MultilanguageTextbox.E2E && npx playwright test --project setup && npm run seed)`
   (the setup project creates `.auth/user.json`). The seed
   prints `Seeded "MLTB Test" (<id>) at /mltb-en/, /mltb-nl/, /mltb-fr/`.
7. Stop the site (the `dotnet run` process and its child `Website-V19.exe`; only the processes you started). Killing
   the process leaves a WAL that is not checkpointed. Fold it in so that no `-wal`/`-shm` remains:
   `python -c "import sqlite3;c=sqlite3.connect('test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db');print(c.execute('pragma integrity_check').fetchall(), c.execute('pragma wal_checkpoint(TRUNCATE)').fetchall());c.close()"`
8. Delete `test-sites/Website-V19/umbraco/Data/TEMP` (so caches rebuild from the database, as in a fresh clone), start
   the site again, wait for `"Run"`, and check `/mltb-nl/` (`#title` `Hallo`, `#intro` empty with
   `data-has-value="false"`, `#altText` `Alt NL`), `/mltb-en/` (`#title` `Hello`, `#altText`
   `data-has-value="false"`) and the Delivery API item with `Accept-Language: fr-BE` (`"title":"Bonjour"`,
   `"intro":null`). Stop it, and checkpoint again as in step 7.
9. Discard the noise (see above, but keep the new database), then
   `git add test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db` by exact path. The `appsettings.json` checkout
   keeps the committed Delivery API block `Umbraco:CMS:DeliveryApi { Enabled, PublicAccess }`.

The seed (`scripts/seed.ts`) is not idempotent: it refuses to run when `MLTB Test` exists. If a seed run fails, stop
the site, delete the database (`Umbraco.sqlite.db*`) and start over from step 3. The seed publishes the starter kit
`Home` first: with `Home` unpublished, `MLTB Test` would be the first published root and Umbraco would serve it at
`/`. Its failure paths (no `Home`, wrong URLs) were only type-checked, never exercised by a failing run.

## Packing facts

- Three nupkgs: the entry package (depends on Core and UI), `.Core` (`lib/net11.0` dll) and `.UI` (`lib/net11.0` dll
  and `staticwebassets/App_Plugins/multilanguagetextbox/` with `umbraco-package.json`, `entry-point.js` and the
  `en`/`nl` localisation chunks).
- Every package contains `icon.png` (from `icon/icon.png`) and `readme.md` (`PackageReadmeFile`, packed from
  `src/assets/readme.md`).
- The UI package only gets the client that `npm run build` last wrote to `wwwroot/App_Plugins/multilanguagetextbox`:
  `dotnet build` and `dotnet pack` do not run the client build. The workflows run `npm run build` before restore,
  build and pack; do the same locally.
- `check-package.ps1` asserts exactly three packages by nuspec id, the dlls, the UI manifest and js, the entry's
  dependencies, `icon.png` and `readme.md` in all three, no `localhost` in the shipped client bundle, and that the
  `umbraco-package.json` version and the entry point's `?v=` equal `VersionPrefix`. Keep the version in
  `src/Directory.Build.props` (`AssemblyVersion`, `VersionPrefix`, `InformationalVersion`) and
  `public/umbraco-package.json` (`version` and `?v=`) in step. The current version is 19.0.0; the consumer range is
  `Umbraco.Cms.Web.Website` `[19.0.0,20.0.0)`.
- Verify packing changes in a fresh clone (`git clone` of the local repository into a temp folder): a stale `obj/` can
  hide a broken setup.

## Conventions

- C#: StyleCop analyzers in the code projects, file headers `// <copyright file="X.cs" company="Our.Umbraco">`,
  primary constructors, nullable enabled with `Nullable` warnings as errors. Test projects have no StyleCop and no
  XML doc requirement. Commit the `packages.lock.json` of every .NET project (`RestorePackagesWithLockFile`).
- Tabs in the client and E2E TypeScript files (`src/.editorconfig`). Import Lit from
  `@umbraco-cms/backoffice/external/lit`, not from `lit`.
- Editor texts go through the localization keys in `src/lang/en.ts` and `src/lang/nl.ts` (section
  `multilanguageTextbox`); add a key to both.
- Test pinned versions: the test site, `Umbraco.Cms.Tests.Integration` and `@umbraco-cms/acceptance-test-helpers`
  pin the same Umbraco version (19.0.0); the client uses `@umbraco-cms/backoffice` `~19.0.0`.
- Move files with `git mv`.
- A behaviour change (stored value, rendering, `HasValue()`, Delivery API, editor behaviour) updates `docs/` in the
  same change, and `docs/upgrading.md` when it changes what an existing site sees.
