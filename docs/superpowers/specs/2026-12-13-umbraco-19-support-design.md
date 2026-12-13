# Umbraco 19 support: design

Date: 2026-12-13. Status: approved by Dave (2026-12-13).

## Intent

Umbraco 19.0.0 is released (NuGet and npm, 2026-12). The package should support it, as package 19.0.0 on `develop`,
the branch for the newest Umbraco major. The Umbraco 18 line (package 18.x) keeps getting fixes and betas from its own
branch, the way the 17 line lives on `v17/develop`. The work therefore has two parts, done in this order:

1. Cut off the 18 line on `v18/develop` and `v18/master`, with a version bump so its betas do not collide with the
   released 18.1.0.
2. Move `develop` to Umbraco 19.0.0 as package 19.0.0.

## Facts that shape it

- Umbraco 19 targets **.NET 11** (`net11.0`); Umbraco 18 is `net10.0`. Every target framework, the CI SDK version
  and the package check move with it. SDK 11.0.101 is installed on the dev machine.
- Available 19.0.0 versions: `Umbraco.Cms.Web.Website`, `Umbraco.Cms`, `Umbraco.Cms.Tests.Integration`,
  `@umbraco-cms/backoffice`, `@umbraco-cms/acceptance-test-helpers`.
- The Clean starter kit has **no stable 19 release**: only `19.0.0-rc04` (depends on `Umbraco.Cms.Web.Website`
  `>= 19.0.0-rc2`, `net11.0`). The test site uses it anyway (Dave's decision); it is never packed.
- `release.yml` uses nuget.org trusted publishing; the policy names the workflow file (`release.yml`), not a branch,
  so the file name must stay and the same file works from `v18/master`.
- A push to `develop` publishes a MyGet beta (`beta-release.yml`). A push to `v18/develop` will do the same once the
  workflow points there.

## Goals

- `v18/develop` and `v18/master` exist on the remote; `v18/develop` builds 18.1.1 betas to MyGet and `v18/master` can
  release 18.x to nuget.org.
- `develop` builds, tests, packs and runs the E2E tests against Umbraco 19.0.0 on .NET 11, as package 19.0.0, with the
  consumer range `Umbraco.Cms.Web.Website` `[19.0.0,20.0.0)`.
- Docs, README, the NuGet readme and CLAUDE.md describe the 19 line, and point 18.x users to `v18/develop`.

## Non-goals

- No behaviour change: stored value, rendering, `HasValue()`, Delivery API and editor stay as in 18.1.0.
- No new features, no clean-up beyond what Umbraco 19 forces.
- No multi-targeting (one package for 18 and 19). Each major keeps its own line.
- No changes to `v17/develop` or `v13/develop` (including its missing `v17/master`).
- No release of 19.0.0 or 18.1.1 to nuget.org; no tags.
- Opening the pull request: Dave opens it (the `gh` login here cannot).

## Anti-goals (a failure even if it builds)

- Any change to the stable public contracts in CLAUDE.md: package IDs, assembly names, namespaces, aliases, the
  configuration keys, the `App_Plugins/multilanguagetextbox` folder, the stored value shape, or public C# members.
- Either data type kind (new, and upgraded from Umbraco 13) stops working on 19.
- A 19 package that installs on Umbraco 18, or an 18.1.1 that installs on 19.
- Incidental test-site runtime noise committed (see CLAUDE.md, "Discarding runtime noise").

## Approaches considered

- **A. New `test-sites/Website-V19` beside V18 (chosen).** Fresh Umbraco 19 site with Clean 19.0.0-rc04 and a scenario
  database rebuilt through the seed; `Website-V18` stays committed but leaves the solution, as V17 did. Matches how the
  18 upgrade was done; a fresh database avoids depending on a major-version migration. Costs one more committed test
  site on `develop`.
- **B. Rename `Website-V18` to `Website-V19` and upgrade in place.** Leaner repository (the 18 site still lives on
  `v18/develop`), but relies on Umbraco migrating the committed database across a major and keeps 18-era leftovers in
  it. Rejected.
- **C. Multi-target `net10.0;net11.0` in one package.** Rejected: 18 and 19 need different Umbraco dependency ranges,
  and the repository keeps one line per major.

## Part 1: cut off the 18 line

1. From the remote state: `v18/develop` from `origin/develop` (`78b7f6f`), `v18/master` from `origin/master`
   (`8f210f3`, the 18.1.0 release merge).
2. One commit on `v18/develop` (direct, as `b6c7671` did for v17), no pull request:
   - `beta-release.yml`: push branches `[ "v18/develop" ]`.
   - `pr-validation.yml`: pull request branches `v18/develop`.
   - `release.yml`: `if: github.ref == 'refs/heads/v18/master'`.
   - Version 18.1.1: `AssemblyVersion`, `VersionPrefix`, `InformationalVersion` in `src/Directory.Build.props`;
     `version` and the entry point's `?v=` in `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/public/umbraco-package.json`.
   - CLAUDE.md on that branch: says it is the Umbraco 18 line (`v18/develop`, releases from `v18/master`, betas from
     a push to `v18/develop`), current version 18.1.1. Nothing else changes; no changelog entry (nothing user-facing).
3. One direct commit on `v18/master` that changes only the `if:` line of `release.yml` to
   `refs/heads/v18/master` (Dave's decision), so 18.x can be released from `v18/master` without waiting for the next
   merge from `v18/develop`. The same line on `v18/develop` keeps the two branches from conflicting at that merge.
4. Check before pushing: `npm run build`, `dotnet build src`, `dotnet test src`, pack and `check-package.ps1` (it
   asserts the manifest version equals `VersionPrefix`).
5. Push both branches. The push of `v18/develop` runs `beta-release.yml` and publishes `18.1.1-beta-<run>` to MyGet;
   that is expected.

## Part 2: develop on Umbraco 19

Branch `feature/v19-support` from `develop` after part 1; one pull request into `develop`, opened by Dave. Merging it
publishes a `19.0.0-beta-<run>` to MyGet. This spec and its plan are committed on that branch (my call).

### Versions and frameworks

- `net11.0` in the three code csproj files, `src/test/Directory.Build.props` and the new test site.
- `src/Directory.Packages.props`: `Umbraco.Cms.Web.Website` `[19.0.0,20.0.0)`, `Umbraco.Cms.Tests.Integration`
  `[19.0.0]`. Other test packages only move if net11 or Umbraco 19 requires it.
- Client: `@umbraco-cms/backoffice` `~19.0.0`. E2E: `@umbraco-cms/acceptance-test-helpers` `19.0.0`.
- Package version 19.0.0 in `src/Directory.Build.props` and `public/umbraco-package.json` (`version`, `?v=`).
- Regenerate every `packages.lock.json` and both `package-lock.json` files, and commit them.

### Code

- Fix what Umbraco 19 breaks in Core, UI, the client, the unit and integration tests and the E2E tests, keeping the
  public contracts above. If a fix would need a contract change, stop and ask Dave.
- What exactly breaks is not known in advance; the builder finds out by building and testing.
- If Umbraco 19 itself changes something observable without breaking a contract (rendering, `HasValue()`, the
  Delivery API output or endpoint, editor behaviour), stop and ask Dave instead of choosing between preserving the
  18.1.0 behaviour in code and documenting the change (my call).

### Test site `test-sites/Website-V19`

- Umbraco 19.0.0 (`Umbraco.Cms`, `Umbraco.Cms.DevelopmentMode.Backoffice`), Clean `19.0.0-rc04`, the same ICU setup
  and the project reference to the entry package. `net11.0`, `IsPackable=false`.
- Carry over from `Website-V18`: the unattended install settings in `appsettings.Development.json`, the Delivery API
  block `Umbraco:CMS:DeliveryApi { Enabled, PublicAccess }` in `appsettings.json`, and
  `Views/mltbTestPage.cshtml`. Builder's call: start from the Umbraco 19 `dotnet new umbraco` template or from a copy
  of V18, whichever gives a site that matches Umbraco 19's own template.
- Launch profile `Website-V19` on the same URLs as V18 (`https://localhost:44350`, http `24709`) so the E2E `.env`
  and `.env.example` stay as they are (my call; V18 is no longer run from `develop`).
- Scenario database built with the CLAUDE.md "Rebuilding the scenario database" steps (V19 paths), checked as in its
  step 8, committed by exact path. The scenario (languages, data types, media, document, values) is the same.
- If Clean 19.0.0-rc04 does not install or run on Umbraco 19.0.0 (its package migration fails, or there is no
  published `Home` for the seed), stop and ask Dave; no fallback is built in advance (my call).
- `src/Our.Umbraco.MultiLanguageTextbox.slnx`: V19 replaces V18. `Website-V18` stays committed, outside the solution,
  untouched.

### CI and scripts

- All three workflows: `dotnet-version: '11.x'`.
- `pr-validation.yml`: E2E against `test-sites/Website-V19`, launch profile `Website-V19`.
- `.github/scripts/check-package.ps1`: `lib/net11.0`.

### Docs (same change)

- `README.md`, `src/assets/readme.md`, `docs/README.md`, `docs/getting-started.md`: Umbraco 19.x on .NET 11; for
  Umbraco 18 use 18.x (branch `v18/develop`).
- `docs/README.md` version table: add 19.x (this documentation) and 18.x linking to
  `https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v18/develop/README.md`; the "exists for" sentence
  includes 19.
- `docs/upgrading.md`: the "From Umbraco 13" sentence lists 19.x; a `## 19.0.0` section: requires Umbraco 19 and
  .NET 11, no change in behaviour or stored data.
- `README.md` changelog: `### 19.0.0` "Support for Umbraco 19".
- CLAUDE.md: Umbraco 19 / .NET 11, version 19.0.0, range `[19.0.0,20.0.0)`, `Website-V19` (Clean 19.0.0-rc04)
  everywhere V18 was meant, `Website-V18` listed like V17 (committed, not in the solution), the branch list with
  `v18/develop`, and the pinned test versions (19.0.0).

### Verification

Everything `pr-validation.yml` runs, locally: doc link self-test and check, client `npm test` and `npm run build`,
`dotnet build src`, `dotnet test src`, pack and `check-package.ps1`, then the E2E suite against a running
`Website-V19`. Pack once more in a fresh clone (CLAUDE.md: a stale `obj/` can hide a broken setup). Discard runtime
noise before every commit.

## Follow-up (not in this change)

- Move the test site to a stable Clean 19 release when it ships.

## Left to the builder

- The fixes Umbraco 19 forces, within the anti-goals.
- How `Website-V19` is scaffolded (template or copy).
- Whether non-Umbraco test package versions need to move for net11.
