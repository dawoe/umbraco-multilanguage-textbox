# Umbraco 19 support: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cut off the Umbraco 18 line on `v18/develop` and `v18/master` (18.1.1 betas), then move `develop` to Umbraco 19.0.0 on .NET 11 as package 19.0.0 with a new `Website-V19` test site.

**Architecture:** Part 1 is two branches with direct commits, pushed. Part 2 is one feature branch, `feature/v19-support`, with one pull request into `develop` that Dave opens. It moves the frameworks and package pins, fixes whatever Umbraco 19 breaks, adds a fresh test site with a rebuilt scenario database, and updates CI, docs and CLAUDE.md.

**Tech Stack:** .NET 11 (SDK 11.0.101), Umbraco 19.0.0, NUnit and Moq, `Umbraco.Cms.Tests.Integration`, TypeScript, Lit, Vite, Vitest, Playwright with `@umbraco-cms/acceptance-test-helpers`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-13-umbraco-19-support-design.md`

## Global Constraints

- The stable public contracts in CLAUDE.md do not change: package IDs, assembly names, root namespaces, the aliases (`Our.Umbraco.MultilanguageTextbox`, `Umbraco.Plain.Json`), the configuration keys `isMandatoryLanguageRequired` and `useTextArea`, `App_Plugins/multilanguagetextbox`, the stored value shape, and the public C# members. If a fix would need a contract change, stop and ask Dave.
- No behaviour change. If Umbraco 19 itself changes something observable (rendering, `HasValue()`, the Delivery API output or endpoint, editor behaviour), stop and ask Dave.
- If Clean `19.0.0-rc04` does not install or run on Umbraco 19.0.0, stop and ask Dave. Build no fallback.
- 18 line: version `18.1.1`, branches `v18/develop` and `v18/master`.
- 19 line: version `19.0.0`, `net11.0`, consumer range `Umbraco.Cms.Web.Website` `[19.0.0,20.0.0)`, `Umbraco.Cms.Tests.Integration` `[19.0.0]`, `@umbraco-cms/backoffice` `~19.0.0`, `@umbraco-cms/acceptance-test-helpers` `19.0.0`, test site `Umbraco.Cms` and `Umbraco.Cms.DevelopmentMode.Backoffice` `19.0.0`, Clean `19.0.0-rc04`.
- The version lives in three places in step: `AssemblyVersion`, `VersionPrefix` and `InformationalVersion` in `src/Directory.Build.props`, and `version` plus the entry point's `?v=` in `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/public/umbraco-package.json`.
- `release.yml` keeps its file name (the trusted publishing policy names it).
- Never commit test-site runtime noise. Before every commit, run `git status` and restore it as in CLAUDE.md, "Discarding runtime noise", using the paths of the site you ran. Never run `git clean`. Add the database by exact path only.
- Run `npm run build` before `dotnet build` and `dotnet pack`. Pack without `--no-build` to an absolute directory, and run `check-package.ps1` with `pwsh`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit every `packages.lock.json` and `package-lock.json` that changes.
- Do not open pull requests (the `gh` login cannot). Push the branch and give Dave a PR description.

## Review Focus

1. **A 19 package installing on Umbraco 18, or 18.1.1 installing on 19.** The packed nuspec dependency ranges must say so. Task 3 and Task 1 inspect the packed nuspecs.
2. **A UI package with a stale client.** `dotnet pack` does not run the client build, so the package could ship a bundle built against the 18 backoffice. Task 6 packs in a fresh clone after `npm run build`.
3. **The upgraded data type kind on 19** (`EditorAlias` and `EditorUiAlias` both `Our.Umbraco.MultilanguageTextbox`). It needs the server-side data editor to still register. The integration tests and the `legacy` property in E2E cover it. Task 3 and Task 5 must keep those tests, unchanged in what they assert.
4. **Docs linking to a branch that doesn't exist yet.** The 18.x row links `v18/develop`, so Part 1 must be pushed before the docs PR. Task 6 checks it with `git ls-remote`.
5. **A scenario database that differs from the committed one** because of a stale WAL, or Clean rewriting views. Task 5 checkpoints the WAL and leaves no `-wal` or `-shm` file. It commits Clean's views only as generated on the fresh install.

---

## Part 1: cut off the 18 line

### Task 1: Create, verify and push `v18/develop` and `v18/master`

**Files (on `v18/develop`):**
- Modify: `.github/workflows/beta-release.yml` (`branches: [ "develop" ]` → `[ "v18/develop" ]`)
- Modify: `.github/workflows/pr-validation.yml` (`- develop` → `- v18/develop`)
- Modify: `.github/workflows/release.yml` (`if: github.ref == 'refs/heads/master'` → `'refs/heads/v18/master'`)
- Modify: `src/Directory.Build.props` (three version properties → `18.1.1`)
- Modify: `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/public/umbraco-package.json` (`version` and `?v=` → `18.1.1`)
- Modify: `CLAUDE.md`. The Branches section says this branch is the Umbraco 18 line: betas from a push to `v18/develop`, releases from `v18/master`, PR validation on PRs into `v18/develop`, and `develop` is the Umbraco 19 line. The current version becomes 18.1.1. Change nothing else.

**Files (on `v18/master`):**
- Modify: `.github/workflows/release.yml`, the `if:` line only (as above)

**Interfaces:**
- Produces: the remote branches `v18/develop` and `v18/master`. Task 6 links `https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v18/develop/README.md`.

- [ ] **Step 1: Fetch and create the branches from the remote state**

```bash
git fetch origin
git switch -c v18/develop origin/develop      # expect 78b7f6f
git branch v18/master origin/master           # expect 8f210f3 (local master is stale; do not use it)
```

- [ ] **Step 2: Make the `v18/develop` edits listed above**

- [ ] **Step 3: Verify the build and the packages**

```bash
(cd src/code/Our.Umbraco.MultilanguageTextbox.UI.Client && npm ci && npm test && npm run build)
dotnet restore src && dotnet build src && dotnet test src
dotnet pack src -c Release -o <abs scratch dir>/pkg18
pwsh .github/scripts/check-package.ps1 -PackageDirectory <abs scratch dir>/pkg18
```

Expected: all tests pass, and `check-package.ps1` reports success, which includes the manifest version equalling `VersionPrefix`. Unzip the entry nupkg's `.nuspec`: version `18.1.1`. In `.Core`'s nuspec, `Umbraco.Cms.Web.Website` has the range `[18.0.0, 19.0.0)`. `git status` shows only the six files above. If the build left noise, restore it.

- [ ] **Step 4: Commit on `v18/develop`**

Message: `Cut off the Umbraco 18 line: workflows on v18 branches, version 18.1.1`.

- [ ] **Step 5: Commit the `if:` line on `v18/master`**

```bash
git switch v18/master
# edit release.yml: if: github.ref == 'refs/heads/v18/master'
git diff --stat   # expect: 1 file, 1 line changed
git commit -am "Release the Umbraco 18 line from v18/master"
```

- [ ] **Step 6: Push both branches**

```bash
git push -u origin v18/develop v18/master
```

Expected: both branches are created on the remote. The push of `v18/develop` starts `Beta Release`, which publishes `18.1.1-beta-<run>` to MyGet. Check with `gh run list --branch v18/develop --limit 1` that it started, and report the result. Don't poll.

---

## Part 2: develop on Umbraco 19

### Task 2: Branch and record the spec and plan

**Files:**
- Add: `docs/superpowers/specs/2026-12-13-umbraco-19-support-design.md`, `docs/superpowers/plans/2026-12-13-umbraco-19-support.md`

- [ ] **Step 1:** `git switch develop && git pull --ff-only && git switch -c feature/v19-support`. The two untracked docs come along.
- [ ] **Step 2:** Commit only those two files: `Add the Umbraco 19 support spec and plan`.

### Task 3: .NET on Umbraco 19 and .NET 11, version 19.0.0

**Files:**
- Modify: `src/code/Our.Umbraco.MultilanguageTextbox/Our.Umbraco.MultilanguageTextbox.csproj`, `src/code/Our.Umbraco.MultilanguageTextbox.Core/Our.Umbraco.MultilanguageTextbox.Core.csproj`, `src/code/Our.Umbraco.MultilanguageTextbox.UI/Our.Umbraco.MultilanguageTextbox.UI.csproj` (`<TargetFrameworks>net11.0</TargetFrameworks>`)
- Modify: `src/test/Directory.Build.props` (`<TargetFramework>net11.0</TargetFramework>`)
- Modify: `src/Directory.Packages.props`: `Umbraco.Cms.Web.Website` `[19.0.0,20.0.0)`, `Umbraco.Cms.Tests.Integration` `[19.0.0]`. Move other packages only if a restore or test run needs it.
- Modify: `src/Directory.Build.props` (versions `19.0.0`), `public/umbraco-package.json` (`version` and `?v=` `19.0.0`)
- Modify: `src/Our.Umbraco.MultiLanguageTextbox.slnx`: remove the `Website-V18` project line, because it is net10 and can't reference a net11 project. Task 4 adds V19.
- Modify: `.github/scripts/check-package.ps1` (lines 95 and 96: `lib/net11.0/`)
- Modify: all three workflows: every `dotnet-version: '10.x'` → `'11.x'` (two in `beta-release.yml`, one in `pr-validation.yml`, two in `release.yml`)
- Modify: whatever C# in Core, the entry package, UI, `Core.Tests` and `Integration.Tests` Umbraco 19 breaks
- Regenerate: every `packages.lock.json` under `src/` (`dotnet restore src --force-evaluate`)

**Interfaces:**
- Consumes: nothing from Part 1.
- Produces: a net11 solution that builds and passes tests on Umbraco 19.0.0, which Task 4 adds the test site to.

- [ ] **Step 1: Retarget and repin as listed, then restore**

Run: `dotnet restore src --force-evaluate`
Expected: restore succeeds, and the lock files now name `net11.0` and Umbraco `19.0.0`.

- [ ] **Step 2: Build and record what breaks**

Run: `dotnet build src`
Expected now: it may fail. Fix each error at its cause, within the Global Constraints. The test projects may need changes to their base classes or setup. Keep every assertion's meaning, especially the tests for both data type kinds, the cultures and the Delivery API.

- [ ] **Step 3: Run the tests**

Run: `dotnet test src`
Expected: everything passes, with the same number of tests as before the change (a test may only be renamed or moved, never dropped). A test that fails because Umbraco 19 behaves differently means stop and ask Dave. Don't change the expected value.

- [ ] **Step 4: Pack and check**

```bash
(cd src/code/Our.Umbraco.MultilanguageTextbox.UI.Client && npm ci && npm run build)
dotnet pack src -c Release -o <abs scratch dir>/pkg19
pwsh .github/scripts/check-package.ps1 -PackageDirectory <abs scratch dir>/pkg19
```

Expected: `check-package.ps1` passes with `lib/net11.0`. In `.Core`'s nuspec, the `net11.0` group has `Umbraco.Cms.Web.Website` with the range `[19.0.0, 20.0.0)`. All three nupkgs are version `19.0.0`.

- [ ] **Step 5: Commit**

Message: `Target Umbraco 19 and .NET 11, version 19.0.0`.

### Task 4: Backoffice client on `@umbraco-cms/backoffice` 19

**Files:**
- Modify: `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/package.json` (`"@umbraco-cms/backoffice": "~19.0.0"`). Move `typescript`, `vite` and `vitest` only if the 19 backoffice's peer ranges need it.
- Regenerate: `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/package-lock.json`
- Modify: whatever in `src/editor/*.ts` and `src/lang/*.ts` the 19 types break, keeping the element name `multilanguage-textbox-editor-ui`, the manifest aliases and settings, and the localization keys

- [ ] **Step 1:** `npm install @umbraco-cms/backoffice@~19.0.0 --save-dev` in the client folder.
- [ ] **Step 2:** Run `npm test && npm run build`. Expected: Vitest passes with the same number of tests, and `tsc` reports no errors. Fix type errors at their cause.
- [ ] **Step 3:** Rebuild the packages as in Task 3, Step 4. Expected: `check-package.ps1` passes, and the shipped bundle contains no `localhost`.
- [ ] **Step 4:** Commit: `Build the backoffice client against Umbraco 19`.

### Task 5: `Website-V19` test site, scenario database, E2E

**Files:**
- Create: `test-sites/Website-V19/` with `Website-V19.csproj` (`net11.0`, `RootNamespace` `Website_V19`, `IsPackable=false`, `CompressionEnabled=false`). It references `Clean` `19.0.0-rc04`, `Umbraco.Cms` `19.0.0` and `Umbraco.Cms.DevelopmentMode.Backoffice` `19.0.0`, the same ICU package and `RuntimeHostConfigurationOption` as V18, the `ProjectReference` to the entry package, and the Razor properties of V18. Also `Program.cs`, `.gitignore`, `Properties/launchSettings.json` (one profile, `Website-V19`, `https://localhost:44350;http://localhost:24709`, the same environment variables as V18), `appsettings.json` (with the `Umbraco:CMS:DeliveryApi { Enabled: true, PublicAccess: true }` block and no `Imaging:HMACSecretKey`), `appsettings.Development.json` (the unattended install values from V18, copied file to file, never quoted anywhere else), `Views/mltbTestPage.cshtml` (copied from V18), `Views/_ViewImports.cshtml`, Clean's views as its install writes them, and `umbraco/Data/Umbraco.sqlite.db`.
- Modify: `src/Our.Umbraco.MultiLanguageTextbox.slnx` (add `../test-sites/Website-V19/Website-V19.csproj` under `/test-sites/`)
- Modify: `src/test/Our.Umbraco.MultilanguageTextbox.E2E/scripts/seed.ts` (line 1 comment and line 18 `viewPath` → `Website-V19`)
- Modify: `src/test/Our.Umbraco.MultilanguageTextbox.E2E/package.json` (`"@umbraco-cms/acceptance-test-helpers": "19.0.0"`; move `@playwright/test` only if the helpers' peer range needs it) and its `package-lock.json`
- Modify: whatever in `src/test/Our.Umbraco.MultilanguageTextbox.E2E/tests/*.ts` and `scripts/seed.ts` the 19 helpers or backoffice break. The seed's scenario values stay exactly the same.
- Modify: `.github/workflows/pr-validation.yml` (lines 76, 94 and 95: `Website-V19`)
- Untouched: `test-sites/Website-V18/`

- [ ] **Step 1: Scaffold.** In the scratchpad, `dotnet new install Umbraco.Templates::19.0.0`, then `dotnet new umbraco -n Website-V19`. Diff its `Program.cs`, csproj and `appsettings*.json` against V18's. Build V19 from the template's files with V18's customisations listed above applied on top.
- [ ] **Step 2: Build.** `dotnet build src`. Expected: the whole solution builds, including Website-V19.
- [ ] **Step 3: Rebuild the scenario database.** Follow CLAUDE.md "Rebuilding the scenario database" steps 2 to 9 with `Website-V19` in every path, profile and process name. Expected: the seed prints `Seeded "MLTB Test" (<id>) at /mltb-en/, /mltb-nl/, /mltb-fr/`. The step 8 checks hold: `/mltb-nl/` has `#title` `Hallo`, `#intro` empty with `data-has-value="false"`, and `#altText` `Alt NL`. `/mltb-en/` has `#title` `Hello` and `#altText` with `data-has-value="false"`. The Delivery API item `mltb-test` with `Accept-Language: fr-BE` returns `"title":"Bonjour"` and `"intro":null`. No `-wal` or `-shm` file is left. If Clean fails to install, or there is no `Home`, stop and ask Dave.
- [ ] **Step 4: Run the E2E suite.** Start the site on the committed database (CLAUDE.md "Test site"), wait for `"serverStatus":"Run"`, then run `(cd src/test/Our.Umbraco.MultilanguageTextbox.E2E && npm ci && npm run test:e2e)`. Expected: all specs pass (`frontend`, `delivery-api`, `data-type`, `editor`) with no retries. Stop the site (only the processes you started), checkpoint the WAL, and discard the noise.
- [ ] **Step 5: Commit.** First check `git status`: only the files listed above, with the database added by exact path. Message: `Add the Umbraco 19 test site with the scenario database; E2E against it`.

### Task 6: Docs, CLAUDE.md, final verification

**Files:**
- Modify: `README.md` and `src/assets/readme.md`: support line `Umbraco 19.x` (.NET 11). For Umbraco 18, use the 18.x package (branch `v18/develop`), then 17 and 13 as now. In `README.md`, add the changelog entry `### 19.0.0` with `- Support for Umbraco 19` above 18.1.0.
- Modify: `docs/README.md`: "supports **Umbraco 19.x** on **.NET 11**". The package exists for 13, 17, 18 and 19. Table: a `19.x | 19.x | This documentation` row, and `18.x | 18.x | [README for 18.x](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v18/develop/README.md)`.
- Modify: `docs/getting-started.md` line 7: Umbraco 19.x on .NET 11. For Umbraco 18, 17 or 13, use the matching major.
- Modify: `docs/upgrading.md`: the "From Umbraco 13" sentence adds `19.x for Umbraco 19`. Add a new `## 19.0.0` section above `## 18.1.0`: it requires Umbraco 19 and .NET 11, and there is no change in behaviour, stored data, aliases or configuration.
- Modify: `CLAUDE.md`: Umbraco 19 (.NET 11) in the overview, `lib/net11.0` in Packing facts, version 19.0.0, range `[19.0.0,20.0.0)`, pinned test versions 19.0.0 and `~19.0.0`. `Website-V19` (Umbraco 19.0.0, Clean 19.0.0-rc04) everywhere the run, scenario, noise and rebuild sections name V18. `Website-V18` gets a line like V17's (committed, not in the solution). The Branches section adds `v18/develop` (Umbraco 18, package 18.x, releases from `v18/master`).

- [ ] **Step 1:** Check that `git ls-remote origin v18/develop` prints a ref. If not, Part 1 isn't pushed yet: stop.
- [ ] **Step 2:** Make the edits listed above.
- [ ] **Step 3:** Run `pwsh .github/scripts/tests/check-doc-links.tests.ps1` and `pwsh .github/scripts/check-doc-links.ps1`. Expected: both pass.
- [ ] **Step 4:** Run `grep -rn "net10\|18\.3\.2\|Umbraco 18\.x" README.md src/assets/readme.md docs/*.md CLAUDE.md`. Expected: only historical mentions (18.x changelog entries, "Before 18.1.0", the 18.x table row, upgrading sections for 18.x and the V18 site line).
- [ ] **Step 5: Fresh-clone verification.** Clone the local repository into the scratchpad, `git switch feature/v19-support`, run the client `npm ci && npm test && npm run build`, then `dotnet build src`, `dotnet test src`, `dotnet pack src -c Release -o <abs>` and `check-package.ps1`. Expected: all green. This is the same sequence as `pr-validation.yml` except the E2E, which Task 5 ran.
- [ ] **Step 6:** Commit: `Document Umbraco 19 support`.
- [ ] **Step 7:** Push `feature/v19-support`. Give Dave a PR description (into `develop`) covering what changed, the Clean rc follow-up, and that merging publishes a `19.0.0-beta` to MyGet. End it with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
