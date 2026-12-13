# Solution restructure, tests, pipelines, client clean-up and docs — design

Date: 2026-12-12
Branch: `feature/solution-restructure` (off `develop`)
Template repo: `C:\forks\OEmbed-Picker-Property-Editor` (called "OEmbed" below), as it stood after its restructure
(merge commit `aa6bf73` on its `develop`, package 18.1.0, Umbraco 18, .NET 10). OEmbed's `develop` has since moved
to Umbraco 19 / .NET 11; do **not** port anything from that later work.
Fallback reference: `C:\forks\umbraco-page-not-found-tracker`, only for what OEmbed does not have.

## Intent

The Multilanguage Textbox is a long-lived, small Umbraco package (Umbraco 18, .NET 10): a property editor that shows
one textbox (or text area) per language configured in Umbraco, mostly used for things like alt texts on media.
It has no automated tests, pipelines that only build and pack, a README that still points at AppVeyor and
our.umbraco.com, and no `CLAUDE.md`. Dave's newer packages share a `code/` + `test/` layout, unit, integration and
E2E tests, stricter CI, public `docs/` and a `CLAUDE.md`. Dave wants this package to look and work like those, so the
three repos stay consistent and future changes (by Dave or by Claude) are safe and verifiable. This is the same
programme Dave ran on OEmbed, and it is built by porting OEmbed's tooling (Dave's pick, see Approaches).

Success: every PR to `develop` runs unit, integration, client and E2E tests plus a package content check; the three
NuGet packages come out as before (same IDs, same consumers' experience); `HasValue()` tells the truth for the
language being viewed; the client's known issues are fixed; an implementer can learn the package from `docs/`;
Claude can work in the repo from `CLAUDE.md`.

## Goals

1. Restructure the solution to OEmbed's layout (`src/code`, `src/test`, `test-sites/`, build props in `src/`).
2. Add unit tests (NUnit + Moq), Umbraco integration tests (`Umbraco.Cms.Tests.Integration`, SQLite), client unit
   tests (Vitest) and E2E tests (Playwright + `@umbraco-cms/acceptance-test-helpers`).
3. Bring the three GitHub workflows up to OEmbed's (tests, pack on every PR, package content check, E2E in CI,
   current action versions, trusted publishing for releases).
4. Fix the server-side bugs the tests expose, including the `HasValue()` behaviour below.
5. Improve the backoffice client (bugs, localisation, read-only, clean-up). Fixes editors notice are welcome.
6. Public documentation in `docs/`, a cleaned-up README, a NuGet readme, and `CLAUDE.md`.

## Non-goals

- No change to the NuGet package IDs or to which packages ship.
- No change to the stored value format (JSON array of `{ "culture": "...", "text": "..." }`), the data editor alias
  `Our.Umbraco.MultilanguageTextbox`, the property editor UI alias `Our.Umbraco.MultilanguageTextbox`, the
  configuration aliases `isMandatoryLanguageRequired` and `useTextArea`, or the public C# types (`Constants`,
  `MultiLanguageTextboxData`, `MultiLanguageTextboxValueConverter`).
- No change to what the Delivery API returns (the text for the request's culture, as a string), **except** the one
  consequence of the `HasValue()` fix that Dave accepted: where the requested culture has no text (or the property
  is empty), the Delivery API returns `null` instead of `""`. Umbraco's `ApiPropertyRenderer.GetPropertyValue` only
  calls the converter when `property.HasValue()` is true and otherwise returns `null`; keeping `""` would mean
  replacing Umbraco's renderer for every property, which is out. Record it in `docs/upgrading.md` and
  `docs/delivery-api.md`; tests assert `null`.
- No new features. In particular **no fallback** to the default language when the viewed language has no text.
- No Umbraco version change; the consumer-facing range stays `[18.0.0, 19.0.0)`.
- No work on the `v13/*`, `v17/*` or older branches.
- No renaming of `develop`/`master`.

## Anti-goals (failure even if it "works")

- A consumer upgrading finds a package missing, a changed ID, a changed stored value, or an existing data type that
  no longer opens or renders — in particular a data type that came from an Umbraco 13 upgrade (see Constraints).
- A view on a multilingual site shows the text of the wrong language (for example a value cached from the first
  culture that rendered it).
- A flaky CI that people learn to re-run.

## Constraints

- **Packages stay the same.** Nothing sets `IsPackable=false` today, so three packages ship:
  `Our.Umbraco.MultilanguageTextbox` (entry, references the other two), `Our.Umbraco.MultilanguageTextbox.Core`
  (README tells people they can install it alone) and `Our.Umbraco.MultilanguageTextbox.UI` (Razor class library
  with the client build in `wwwroot/App_Plugins/multilanguagetextbox`). All three keep their project names, assembly
  names, root namespaces and package IDs. (NuGet IDs are case-insensitive; the README writes `MultiLanguageTextbox`,
  the projects `MultilanguageTextbox`. Leave the project casing alone.) Record a package baseline (IDs, version,
  dependencies, file list) before stage 1, as OEmbed did, and compare after.
- **Two kinds of data type must keep working.**
  - Upgraded from Umbraco 13: `EditorAlias` **and** `EditorUiAlias` both `Our.Umbraco.MultilanguageTextbox`, with the
    v13 configuration keys `isMandatoryLanguageRequired` and `useTextArea` (the server-side
    `MultiLanguageTextboxDataEditor` exists so these keep working, PR #21). Checked against the sources: in v13
    (`origin/v13/develop`) the editor is code-based (a C# `[DataEditor]` with `editor.html`), and Umbraco's v14
    migration `AddEditorUiToDataType` (Umbraco-CMS `v14/dev`,
    `src/Umbraco.Infrastructure/Migrations/Upgrade/V_14_0_0/`) sets `EditorUiAlias = EditorAlias` for a non-core,
    code-based editor (and also when its split data is missing), leaving `EditorAlias` unchanged.
  - Created in Umbraco 14+: `EditorAlias` `Umbraco.Plain.Json` (the client manifest's `propertyEditorSchemaAlias`)
    with `EditorUiAlias` `Our.Umbraco.MultilanguageTextbox`.

  The value converter keys on `EditorUiAlias`, so both kinds convert. Integration tests and the E2E scenario seed the
  upgraded kind with exactly those values (no need to build a real v13 upgrade); the stored value shape is the same
  in v13 (`[{ "culture", "text" }]`, written by the AngularJS controller for every language, empty ones included).
- **No real credentials.** Tests use the test site's unattended install values only.
- Beta builds keep going to MyGet (`MYGET_API_KEY`, feed `dawoe-umbraco`) on push to `develop`. Releases go to
  nuget.org from `master` via `workflow_dispatch`, switched to trusted publishing as in OEmbed (`NuGet/login`,
  secret `NUGET_USER`, policy for repository `umbraco-multilanguage-textbox` and workflow file `release.yml`).
  Dave sets up the nuget.org policy and the secret; the workflow and `CLAUDE.md` say so.

## Approaches considered

The main "how" was which repo to port the tooling from (workflows, `.github/scripts`, test project setup, E2E
harness, `CLAUDE.md` shape).

- **A. Port from OEmbed.** Same kind of package (one property editor, entry + Core + UI, Lit client with Vitest,
  Website-V18 with a committed scenario database), built a week earlier on the same Umbraco 18 / .NET 10.
  `check-package.ps1`, `check-doc-links.ps1`, the trusted-publishing `release.yml` and the integration-test setup
  carry over with renames. Least work, closest match.
- **B. Port from page-not-found-tracker.** The original reference, but a much bigger package (persistence projects,
  migrations, Management API, OpenAPI client); most of it would be stripped again, ending roughly where OEmbed is.
- **C. Start from Umbraco's templates** (`dotnet new umbraco-extension`, acceptance-test template). Umbraco's
  defaults instead of Dave's; the repos would drift apart — against the reason for this work.

**Chosen: A** (Dave's pick). E2E data follows OEmbed's choice too: a **committed SQLite scenario database** in the
test site.

## Decided design

### 1. Layout

```
src/
  Our.Umbraco.MultiLanguageTextbox.slnx         (folders /code, /test, /test-sites, /_BuildProps as OEmbed)
  Directory.Build.props, Directory.Packages.props   (moved up from src/code/)
  stylecop.json, .editorconfig
  code/
    Our.Umbraco.MultilanguageTextbox/              entry package
    Our.Umbraco.MultilanguageTextbox.Core/
    Our.Umbraco.MultilanguageTextbox.UI/           Razor class library (client build output, gitignored)
    Our.Umbraco.MultilanguageTextbox.UI.Client/    Lit + Vite + Vitest
  test/
    Directory.Build.props                          as OEmbed's (IsPackable=false, NUnit, Moq, coverlet), but net10.0
    Our.Umbraco.MultilanguageTextbox.Core.Tests/
    Our.Umbraco.MultilanguageTextbox.Integration.Tests/
    Our.Umbraco.MultilanguageTextbox.E2E/          Playwright (npm project, not in the slnx)
  assets/readme.md                                 NuGet readme (absolute GitHub links)
test-sites/
  Website-V18/                                     was src/testsites/Website-V18; in the slnx, IsPackable=false
  Website-V17/                                     was src/testsites/Website-V17; kept on disk, not in the slnx
docs/                                              public docs + docs/superpowers (internal specs and plans)
CLAUDE.md
.github/workflows/  pr-validation.yml, beta-release.yml, release.yml
.github/scripts/    check-package.ps1, check-doc-links.ps1 (+ tests/), list-packages.ps1
```

- Use `git mv` so history follows the files. Update every relative path (project references, `AdditionalFiles` for
  `stylecop.json`, the icon and readme `None Include`, the Vite `outDir`, workflow `working-directory`s, the test
  sites' project references, the `.gitignore` entries).
- **Delete `src/testsites/Website-V13`** (net8 / Umbraco 13; it cannot build against this branch, and
  `v13/develop` keeps it).
- Fix Website-V18's `RootNamespace` (`Website_V17` → `Website_V18`) and give it one launch profile `Website-V18`, as
  OEmbed.
- `InternalsVisibleTo` for the test projects (the configuration types and the data editor are `internal`).
- Add `.gitattributes` (`*.sqlite.db` binary) as OEmbed.

### 2. Unit tests (`Core.Tests`)

At least:
- `MultiLanguageTextboxValueConverter`: `IsConverter` true for `EditorUiAlias` `Our.Umbraco.MultilanguageTextbox`,
  false otherwise; `GetPropertyValueType` is `string`; conversion of null, empty, whitespace, `"[]"`, one culture,
  several cultures, culture matched case-insensitively, the viewed culture missing, its `text` null/empty, invalid
  JSON, non-JSON text; `IsValue` per the rules below.
- `MultiLanguageTextboxData` JSON shape (`culture`, `text`).
- Configuration defaults and that the configuration editor maps `isMandatoryLanguageRequired` and `useTextArea`.
- `Constants.PropertyEditorAlias`.

**Server-side fixes** (each with a failing test first and a note in `docs/upgrading.md`):
- **`HasValue()` answers for the language being viewed** (Dave's decision). `IsValue` is false for: null, empty or
  whitespace source, `"[]"`, invalid JSON, and a valid value with no entry — or only an empty/whitespace `text` —
  for the current culture. So on the English site a media item with only Dutch alt text has `HasValue("alt")` false,
  and `Value<string>("alt")` stays `""`. Whitespace-only text counts as no value (Claude's call; the client
  validators already trim).
- **Invalid stored JSON** yields `""` and no value (no exception reaches the view) and is logged as a warning with
  the property alias, instead of throwing inside the view.
- **Per-culture correctness of caching.** The converted value depends on the variation context's culture, but the
  property is invariant. Find out whether Umbraco's cache for this converter's cache level can serve one culture's
  text to another (or one culture's `HasValue` to another); choose the cache level that cannot, and prove it in the
  integration tests (two cultures read in sequence from the same published item).

Any further bug the tests turn up is reported to Dave, not fixed silently.

### 3. Integration tests (`Integration.Tests`)

Set up as OEmbed's (`Umbraco.Cms.Tests.Integration`, its NUnit/deps.json workarounds, `appsettings.Tests.json`,
SQLite). With at least two languages (one default, one not):
- Umbraco boots with the package composed in; the data editor `Our.Umbraco.MultilanguageTextbox` is registered.
- For both data type kinds (Plain.Json + UI alias, and the upgraded `Our.Umbraco.MultilanguageTextbox` editor):
  create a data type, a content type (and a media type) with the property, save and publish an item with texts in
  both languages and one with text in only one language; read it back as published content under each culture
  (`Value<string>`, `HasValue`), in sequence, and through the Delivery API output for each culture
  (`Accept-Language`; `null` where the culture has no text).
- The data type configuration (`isMandatoryLanguageRequired`, `useTextArea`) round-trips.

### 4. Client unit tests (Vitest)

Added to `UI.Client` (`npm test` = `vitest run`, as OEmbed). Pull the pure logic into a module (e.g. `value.ts`) and
test it: read the text for a culture, set the text for a culture (insert and update), what is stored when every text
is cleared, "has any value", missing mandatory languages, and the validator decisions (property mandatory vs
"mandatory languages required"). Element tests with the language context mocked where cheap.

### 5. E2E tests (Playwright, committed scenario database)

- `test-sites/Website-V18` gets a committed scenario database (gitignore exception) containing at least:
  - Languages: a default mandatory language, a second mandatory language and a non-mandatory one
    (e.g. `en-US`, `nl-NL`, `fr-BE`).
  - Data types: text field; text area (`useTextArea`); "mandatory languages required"
    (`isMandatoryLanguageRequired`); and one of the upgraded kind (`EditorAlias` `Our.Umbraco.MultilanguageTextbox`).
  - A document type and template that render the properties, and a media type (an image with an alt text) using the
    package, since media is the main use case.
  - Published content and media with texts in all languages, in only some, and none.
  - The Delivery API enabled with public access.
- The front end must be testable in at least two cultures (e.g. culture and hostnames on the test root); how is left
  to the builder.
- Tests: data type settings show and save both toggles; the editor shows one field per language, text field vs text
  area; typing and saving keeps each culture's text; read-only mode; the property marked mandatory blocks publishing
  when every language is empty; "mandatory languages required" names the missing mandatory languages and blocks
  publishing; the upgraded data type opens and saves; the front end renders the right text per culture and uses
  `HasValue` correctly (an empty culture renders nothing); the Delivery API returns the right text per
  `Accept-Language`, and `null` for a culture without text.
- Credentials are the site's unattended test values; never real ones. Document the rebuild of the scenario database
  in `CLAUDE.md` as OEmbed does (seed script, WAL checkpoint, discarding runtime noise).

### 6. Pipelines

Port OEmbed's three workflows (as of `aa6bf73`), renamed: pinned Node, `npm ci` → `npm test` → `npm run build` for
the client; `dotnet restore` → `build` → `test` with coverage; `dotnet pack` (no `--no-build`) →
`check-package.ps1`. `pr-validation.yml` also runs the doc-link check (and its self-test), starts the test site,
waits for `"serverStatus":"Run"`, runs E2E and uploads results and the site log on failure. `beta-release.yml`
(push to `develop`, suffix `beta-<run>`, MyGet) and `release.yml` (`workflow_dispatch` on `master`, nuget.org via
trusted publishing) run the same build/test/pack/check before publishing. `check-package.ps1` asserts exactly the
three packages, the dlls, the UI manifest and js, the entry's dependencies, `icon.png` and `readme.md` in all three,
no `localhost` in the bundle, and that `umbraco-package.json`'s version equals `VersionPrefix`.

### 7. Client improvements (after the Vitest and E2E stage)

Stored value shape must not change.
- **Localise** the UI strings ("Loading languages...", the mandatory messages, the settings labels and descriptions)
  through a localization manifest, English and Dutch (Claude's call); use Umbraco's own required message where it
  fits.
- **Read-only**: honour the property's read-only state (inputs read-only, no change events).
- **Validation without private API**: replace the `_runValidators` cast with the form control mixin's public way to
  re-validate (verify the current mandatory and mandatory-languages behaviour first, keep it, fix it if broken).
- **Empty value**: when every text is cleared, store a value `IsValue` treats as empty (keep in step with stage 2).
- **Version drift**: `umbraco-package.json` version and the entry point's `?v=` must follow `VersionPrefix`
  (enforced by `check-package.ps1`).
- Clean-up as OEmbed: remove the direct `lit` dependency if the backoffice's external Lit suffices, consistent
  formatting (tabs, as OEmbed), dead code.

### 8. Docs and CLAUDE.md

- `docs/`: `README.md` (index), `getting-started.md` (install, which package to use), `configuration.md` (data type
  settings, how mandatory and "mandatory languages required" interact), `rendering.md` (Razor, `Value<string>`,
  `HasValue` per viewed language, multilingual sites, media alt text), `delivery-api.md` (output per
  `Accept-Language`), `upgrading.md` (from Umbraco 13, the two data type kinds, the `HasValue` change). Relative-link
  check in CI.
- Root README: GitHub Actions + NuGet + MyGet badges, drop AppVeyor and our.umbraco.com, link to `docs/`. Update
  `umbraco-marketplace.json` (`DocumentationUrl` to `docs/`, `DiscussionForumUrl` and screenshot URLs if images move)
  and `CONTRIBUTING.md` (drop the our.umbraco.com support link).
- NuGet readme (`PackageReadmeFile`) in all three packages.
- `CLAUDE.md` modelled on OEmbed's: overview, branches, layout, build/test/run commands, the test site, the scenario
  database and how to rebuild it, packing facts, the "a behaviour change updates the docs in the same change" rule,
  specs/plans list.

### 9. Stages

Each stage leaves `develop` green and is its own PR into `develop`:
1. Restructure + pipelines (no behaviour change; baseline + pack + package check prove the packages are unchanged).
2. Unit and integration tests, plus the server-side fixes they drive.
3. Vitest and E2E (scenario database, E2E in CI).
4. Client improvements.
5. Docs, README, marketplace file, `CLAUDE.md`.

## Calls made by Claude (check these)

- Keep the `Our.Umbraco.MultilanguageTextbox*` project names, casing and namespaces; only folders move.
- Delete Website-V13 from `develop`; keep Website-V17 on disk outside the solution, as OEmbed.
- Port OEmbed's state at `aa6bf73` (Umbraco 18 / .NET 10), not its later Umbraco 19 work.
- Whitespace-only text counts as no value for `HasValue`.
- English and Dutch localisation.
- Test languages `en-US` (default), `nl-NL`, `fr-BE`.
- Move the icon from `icon/icon.png` to `src/assets/` or keep it — whichever keeps the marketplace and package links
  working; the package must still contain `icon.png`.
- Version: the `HasValue` change (and with it the Delivery API `null`) is a behaviour change, so bump to `18.1.0`
  in the stage that ships it.
- One PR per stage.

## Left to the builder

- Exact test names and file split; Vitest environment (follow OEmbed).
- How the scenario database is built (backoffice by hand, Umbraco MCP or a seed script as OEmbed) and whether the
  site keeps the Clean starter kit it uses today; document the steps in `CLAUDE.md`.
- How the front end is made to serve two cultures.
- The concrete cache level, as long as the per-culture tests prove it.
- Exact concrete versions of test packages in `Directory.Packages.props` (pin one current 18.x for the test site,
  the integration tests and the acceptance test helpers, as OEmbed).
