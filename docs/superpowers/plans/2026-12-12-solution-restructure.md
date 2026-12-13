# Solution restructure, tests, pipelines, client clean-up and docs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the Multilanguage Textbox to OEmbed's foundation (layout, unit/integration/Vitest/E2E tests, CI, docs, CLAUDE.md), make `HasValue()` answer for the language being viewed, fix what the tests expose, and improve the client, without changing the three NuGet packages or the stored value.

**Architecture:** Five stages, each its own PR into `develop`, each leaving `develop` green: (1) move projects to OEmbed's layout and port its CI and package check; (2) .NET unit and integration tests plus the server fixes (`HasValue` per culture, invalid JSON); (3) Vitest and Playwright E2E against a committed scenario database with three languages, E2E in CI; (4) client improvements driven by a pure `value.ts` module; (5) docs, README, marketplace file, CLAUDE.md.

**Tech Stack:** .NET 10, Umbraco 18, NUnit 4 + Moq (unit), `Umbraco.Cms.Tests.Integration` + NUnit 3.14 (integration, SQLite), Lit + Vite + Vitest (client), Playwright + `@umbraco-cms/acceptance-test-helpers` (E2E), GitHub Actions, PowerShell check scripts.

**Spec:** `docs/superpowers/specs/2026-12-12-solution-restructure-design.md`
**Template repo (read it, port from it):** `C:\forks\OEmbed-Picker-Property-Editor` at commit **`aa6bf73`** ("OEmbed"). Read files with `git -C C:\forks\OEmbed-Picker-Property-Editor show aa6bf73:<path>`; never from its working tree (its `develop` is on Umbraco 19 / .NET 11). Its plan `docs/superpowers/plans/2026-12-04-solution-restructure.md` and its `CLAUDE.md` record the pitfalls it hit; read both before starting.

## Global Constraints

- Package IDs, assembly names, root namespaces stay: `Our.Umbraco.MultilanguageTextbox`, `Our.Umbraco.MultilanguageTextbox.Core`, `Our.Umbraco.MultilanguageTextbox.UI` (this casing). All three stay packable; everything else `IsPackable=false`.
- Consumer range stays `Umbraco.Cms.Web.Website` `[18.0.0,19.0.0)`. Test site, `Umbraco.Cms.Tests.Integration` and `@umbraco-cms/acceptance-test-helpers` pin **18.3.2** (as OEmbed). `@umbraco-cms/backoffice` in the client `~18.3.2`.
- Stored value unchanged: JSON array of `{ "culture": "...", "text": "..." }`. Aliases unchanged: data editor `Our.Umbraco.MultilanguageTextbox`, property editor UI `Our.Umbraco.MultilanguageTextbox`, schema `Umbraco.Plain.Json`, config keys `isMandatoryLanguageRequired`, `useTextArea`. The `App_Plugins/multilanguagetextbox` folder name stays.
- Public C# surface unchanged: no removed or changed public members; additive constructors allowed (keep the old one).
- Two data type kinds must work everywhere they are tested: **new** = `EditorAlias` `Umbraco.Plain.Json` + `EditorUiAlias` `Our.Umbraco.MultilanguageTextbox`; **upgraded** = `EditorAlias` and `EditorUiAlias` both `Our.Umbraco.MultilanguageTextbox`.
- Test languages: `en-US` (default, mandatory), `nl-NL` (mandatory), `fr-BE` (not mandatory).
- Test credentials: the test site's unattended values (already in `test-sites/Website-V18/appsettings.Development.json`). Never real ones; never repeat them outside that file, `.env.example` and CI env.
- Beta: push to `develop` → MyGet (`secrets.MYGET_API_KEY`, `https://www.myget.org/F/dawoe-umbraco/api/v3/index.json`, suffix `beta-<run_number>`). Release: `workflow_dispatch` on `master` → nuget.org via trusted publishing (`NuGet/login`, `secrets.NUGET_USER`; policy owner `dawoe`, repository `umbraco-multilanguage-textbox`, workflow `release.yml`). Dave creates the policy and the secret.
- C# style as today: StyleCop, file headers `// <copyright file="X.cs" company="Our.Umbraco">`, primary constructors, nullable enabled with `WarningsAsErrors` `Nullable`. Test projects: no StyleCop, no XML doc requirement.
- Keep `RestorePackagesWithLockFile`: commit the `packages.lock.json` of every new .NET project.
- Keep `icon/icon.png` and `images/` where they are (marketplace and README link to them).
- Move files with `git mv`. Branches: stage 1 on `feature/solution-restructure` (holds the spec and this plan); stage N on `feature/solution-restructure-<N>` from `develop` once stage N−1 is merged (from stage N−1's branch if not). One PR per stage into `develop`.
- A behaviour change updates `docs/upgrading.md` in the same commit (the file is created in Task 6).

## Review Focus

1. **Culture code casing differs between stored value and language** (`"nl-nl"` stored, language `nl-NL`): the right text still shows on the site, in `HasValue`, and in the editor. Pinned in Task 4 (`Culture_Is_Matched_Case_Insensitively`, `IsValue_Matches_Culture_Case_Insensitively`) and Task 7 (`getText_Matches_Culture_Case_Insensitively`).
2. **One published item read under two cultures in one process** must not return the first culture's text or `HasValue` to the second. Pinned in Task 6 (`Same_Item_Read_In_Two_Cultures_In_Sequence`).
3. **Text with only spaces** counts as empty for `HasValue`, the mandatory checks and what is stored. Pinned in Task 4 (`IsValue_False_For_Whitespace_Text_Of_Current_Culture`) and Task 7/10 (`hasAnyText_Ignores_Whitespace`, `toStoredValue_All_Whitespace_Is_Undefined`).
4. **A stored value written by v13** (every language present, empty ones as `""`) behaves like any other: empty languages have no value. Pinned in Task 4 (`V13_Shaped_Value_Empty_Culture_Has_No_Value`).
5. **A language added after content was saved** (no entry for it in the stored value) shows an empty field in the editor and no value on the site, without errors. Pinned in Task 4 (`Missing_Culture_Entry_Is_Empty_String`) and Task 7 (`getText_Unknown_Culture_Is_Empty`).

---

## Stage 1 — Restructure and pipelines (no behaviour change)

### Task 1: Record the package baseline

**Files:**
- Create: `docs/superpowers/plans/2026-12-12-package-baseline.txt`

- [ ] **Step 1: Build the client and pack the current solution** (pwsh, repo root):
```
cd src/code/Our.Umbraco.MultilanguageTextbox.UI.Client; npm ci; npm run build; cd ../../..
dotnet pack src -c Release -o $env:TEMP/mltb-baseline
```
Expected: three `.nupkg` (plus `.snupkg`).
- [ ] **Step 2: Write every package's ID, version, dependencies and file entries** to the baseline file (port the approach of OEmbed's `.github/scripts/list-packages.ps1`; add that script here as `.github/scripts/list-packages.ps1` and use it).
- [ ] **Step 3: Commit** `git commit -m "chore: record NuGet package baseline before restructure"`

### Task 2: Move to OEmbed's layout

**Files:**
- Move: `src/code/Directory.Build.props`, `src/code/Directory.Packages.props` → `src/`
- Move: `src/testsites/Website-V18` → `test-sites/Website-V18`; `src/testsites/Website-V17` → `test-sites/Website-V17`
- Delete: `src/testsites/Website-V13`
- Modify: `src/Directory.Build.props`, `src/Directory.Packages.props`, the three code csproj, `src/Our.Umbraco.MultiLanguageTextbox.slnx`, `test-sites/Website-V18/Website-V18.csproj`, `test-sites/Website-V17/Website-V17.csproj`, `.gitignore`, `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/vite.config.ts` (verify `outDir` still resolves)

- [ ] **Step 1: `git mv` and `git rm -r` as listed.**
- [ ] **Step 2: Split the props as OEmbed does.**
  - `src/Directory.Build.props`: shared metadata and versions (unchanged values), `ImplicitUsings`, `Nullable`, `WarningsAsErrors`, `LangVersion`, `RestorePackagesWithLockFile`, `DisableImplicitNuGetFallbackFolder`, `NuGetAuditMode`, `AdditionalFiles` `$(MSBuildThisFileDirectory)stylecop.json`, icon `None Include="$(MSBuildThisFileDirectory)../icon/icon.png"`, OEmbed's `InternalsVisibleTo` block (`$(AssemblyName).Tests`, `Our.Umbraco.MultilanguageTextbox.Integration.Tests`, `DynamicProxyGenAssembly2`) and its `RemoveLuceneAnalyzer` target. Drop `ArtifactsPath` (OEmbed has none).
  - Each of the three code csproj: `<TargetFrameworks>net10.0</TargetFrameworks>`, `Umbraco.Cms.Web.Website` and `StyleCop.Analyzers` references, `GenerateDocumentationFile`, `IncludeSymbols`/`SymbolPackageFormat` (as they get them today).
- [ ] **Step 3: Test sites.** `Website-V18.csproj`: project reference `..\..\src\code\Our.Umbraco.MultilanguageTextbox\Our.Umbraco.MultilanguageTextbox.csproj`, `<IsPackable>false</IsPackable>`, `RootNamespace` `Website_V18`. Same reference and `IsPackable` for V17 (on disk only, not built). `launchSettings.json`: single profile `Website-V18` on `https://localhost:44350;http://localhost:24709` with OEmbed's environment block shape; the unattended values come from `appsettings.Development.json` as today.
- [ ] **Step 4: slnx in OEmbed's shape**: `/_BuildProps/` (`.editorconfig`, `Directory.Build.props`, `Directory.Packages.props`, `stylecop.json`, `../umbraco-marketplace.json`), `/code/` (three csproj), `/test-sites/` (`../test-sites/Website-V18/Website-V18.csproj`, built in Release too), `/test/` (empty).
- [ ] **Step 5: `.gitignore`**: replace the old `UI/wwwroot/App_Plugins/multilanguagetextbox/` line's path if needed and add OEmbed's block (`test-sites/*/umbraco/Data/TEMP/`, `test-sites/*/umbraco/Logs/`, `test-sites/*/wwwroot/media/`, `src/test/*/umbraco/`, `src/test/*/TEMP/`, `**/test-results/`, `**/playwright-report/`, `src/test/*E2E/.auth/`, `**/coverage.cobertura.xml`). Drop the dead `build/...` lines.
- [ ] **Step 6: Verify**: `dotnet build src -c Release` → 0 errors, no new warnings. `dotnet run --project test-sites/Website-V18 --launch-profile Website-V18` → site starts; stop it; discard runtime noise.
- [ ] **Step 7: Pack and diff** against the baseline with `list-packages.ps1` → identical (the `lib/net10.0` paths, the dependency group, the file list). Any difference is a bug in this task.
- [ ] **Step 8: Commit** `git commit -m "refactor: move to OEmbed's layout (props in src, test-sites, drop Website-V13)"`

### Task 3: Package content check and pipelines

**Files:**
- Create: `.github/scripts/check-package.ps1` (port OEmbed's)
- Modify: `.github/workflows/pr-validation.yml`, `beta-release.yml`, `release.yml` (port OEmbed's three)

**Interfaces:**
- Produces: `check-package.ps1 -PackageDirectory <dir>`; non-zero exit with a message listing what is wrong. Task 12 and Task 14 extend it.

- [ ] **Step 1: Port `check-package.ps1`** with this package's facts: exactly three packages with the Global Constraints IDs; Core has `lib/net10.0/Our.Umbraco.MultilanguageTextbox.Core.dll`; UI has `lib/net10.0/Our.Umbraco.MultilanguageTextbox.UI.dll`, `staticwebassets/App_Plugins/multilanguagetextbox/umbraco-package.json` and `.../entry-point.js`; the entry package depends on Core and UI; `icon.png` in all three; no `localhost` under the UI's `App_Plugins`. Leave out OEmbed's readme and version checks for now (Tasks 12 and 14 add them).
- [ ] **Step 2: Prove it**: empty temp folder → fails with "Expected 3 packages"; Task 2's pack output → passes.
- [ ] **Step 3: Port the three workflows** from OEmbed with the paths of this repo: same action versions, Node `24.23.0`, `permissions: contents: read`, pwsh, `npm ci` → `npm run build` → `dotnet restore` → `build` → `test` (harmless with no tests yet) → `pack` without `--no-build` → `check-package.ps1`. `pr-validation.yml` packs too; leave out its npm test, doc-link and E2E steps (Tasks 7, 9, 13 add them). `release.yml` uses trusted publishing exactly as OEmbed's, with this repository's name in its comment; `beta-release.yml` keeps MyGet.
- [ ] **Step 4: Verify locally** from a clean `git clean -xfd -e node_modules` tree: the workflow's command sequence succeeds.
- [ ] **Step 5: Commit, push, open the stage 1 PR into `develop`**; CI green. In the PR description, tell Dave the release needs the nuget.org trusted-publishing policy and the `NUGET_USER` secret before the next release.
```
git commit -m "ci: package content check, pack on every PR, trusted publishing"
```

---

## Stage 2 — .NET unit and integration tests, server fixes

### Task 4: Test infrastructure, value converter tests and fixes

**Files:**
- Create: `src/test/Directory.Build.props` (port OEmbed's; `TargetFramework` **net10.0**; after the import, remove `StyleCop.Analyzers` and set `GenerateDocumentationFile` false)
- Modify: `src/Directory.Packages.props` (OEmbed's test package versions: `Microsoft.NET.Test.Sdk` 18.10.1, `NUnit` 4.4.0, `NUnit.Analyzers` 4.9.2, `NUnit3TestAdapter` 5.2.0, `coverlet.collector` 6.0.4, `coverlet.msbuild` 6.0.4, `Moq` 4.21.0, `Umbraco.Cms.Tests.Integration` `[18.3.2]`)
- Create: `src/test/Our.Umbraco.MultilanguageTextbox.Core.Tests/Our.Umbraco.MultilanguageTextbox.Core.Tests.csproj` (refs Core), `.../MultiLanguageTextboxValueConverterTests.cs`
- Modify: `src/code/Our.Umbraco.MultilanguageTextbox.Core/MultiLanguageTextboxValueConverter.cs`, slnx `/test/`

**Interfaces:**
- Produces: `public MultiLanguageTextboxValueConverter(IVariationContextAccessor variationContextAccessor, IJsonSerializer jsonSerializer, ILogger<MultiLanguageTextboxValueConverter> logger)` marked `[ActivatorUtilitiesConstructor]`; the existing two-argument constructor stays and uses `NullLogger<MultiLanguageTextboxValueConverter>.Instance`.

Test helper: Moq `IPublishedPropertyType` with `EditorUiAlias = "Our.Umbraco.MultilanguageTextbox"`, `Alias = "altText"`; Moq `IVariationContextAccessor` whose `VariationContext` is `new VariationContext("nl-NL")` (or the culture under test); Umbraco's real `SystemTextJsonSerializer` built as in OEmbed's `OEmbedPickerValueConverterTests`. Value used throughout: `[{"culture":"en-US","text":"Hello"},{"culture":"nl-NL","text":"Hallo"}]`.

- [ ] **Step 1: Write the tests** (existing behaviour first, then the **fix** ones):
  - `IsConverter_True_For_Ui_Alias_Only` (`Our.Umbraco.MultilanguageTextbox` vs `Umbraco.TextBox`); `IsConverter_True_For_Upgraded_Data_Type` (EditorAlias and EditorUiAlias both the package alias)
  - `PropertyValueType_Is_String`
  - `Returns_Text_Of_Current_Culture` (nl-NL → `Hallo`, en-US → `Hello`); `Culture_Is_Matched_Case_Insensitively` (stored `"nl-nl"`) — Review Focus 1
  - `Missing_Culture_Entry_Is_Empty_String` (fr-BE) — Review Focus 5; `Null_Text_Is_Empty_String`
  - `Empty_Sources_Are_Empty_String` (`null`, `""`, `"  "`, `"[]"`)
  - `Invalid_Json_Is_Empty_String_And_Logs_Warning` (`"[{"`; one `LogLevel.Warning` whose message contains `altText`) — **fix** (today it throws); `Non_Json_Text_Is_Empty_String` (`"hello"`)
  - `IsValue_False_For_Empty_Sources` (`null`, `""`, `"  "`, `"[]"`, `" [ ] "`) — **fix** for `null`, `""`, whitespace
  - `IsValue_False_For_Invalid_Json` — **fix**
  - `IsValue_False_When_Current_Culture_Missing` (fr-BE) — **fix**
  - `IsValue_False_For_Whitespace_Text_Of_Current_Culture` (`"text":"  "`) — **fix**, Review Focus 3
  - `IsValue_True_For_Text_Of_Current_Culture`; `IsValue_Matches_Culture_Case_Insensitively` — Review Focus 1
  - `V13_Shaped_Value_Empty_Culture_Has_No_Value` (`[{"culture":"en-US","text":"Hello"},{"culture":"nl-NL","text":""}]` under nl-NL → `IsValue` false, value `""`) — **fix**, Review Focus 4
  - `MultiLanguageTextboxData_Serializes_Culture_And_Text` (System.Text.Json names `culture`, `text`)
- [ ] **Step 2: Run** `dotnet test src --filter FullyQualifiedName~MultiLanguageTextboxValueConverterTests` → only the **fix** tests fail. A non-fix failure: stop and report to Dave.
- [ ] **Step 3: Implement the fixes.**
  - `IsValue(value, PropertyValueLevel.Source)`: false for null/whitespace, for `[]` (whitespace ignored), for invalid JSON, and when the entry for `variationContextAccessor.VariationContext?.Culture` (case-insensitive) is missing or its text is null/whitespace; true otherwise. Return a definite `bool` at Source level so Umbraco never falls through to the object level. Share one private parse helper with the conversion.
  - Conversion: catch the deserialisation exception, `logger.LogWarning(exception, "Could not read the Multilanguage Textbox value of property {PropertyAlias}.", propertyType.Alias)`, return `string.Empty`. Do not log from `IsValue`.
  - Keep `GetPropertyCacheLevel` at the base default unless Task 6's per-culture test fails.
- [ ] **Step 4: Run all Core tests** → pass. `dotnet build src -c Release` → no new warnings.
- [ ] **Step 5: Commit** `git commit -am "test: value converter tests; HasValue per viewed language, log invalid JSON"`

### Task 5: Remaining unit tests

**Files:**
- Create: `src/test/Our.Umbraco.MultilanguageTextbox.Core.Tests/ConfigurationTests.cs`, `.../DataEditorTests.cs`

- [ ] **Step 1: Write the tests**: `Configuration_Defaults_Are_False` (both properties); `ConfigurationEditor_Maps_Both_Keys` (`new MultiLanguageTextboxConfigurationEditor(ioHelperMock).ToConfigurationObject(new Dictionary<string, object> { ["isMandatoryLanguageRequired"] = true, ["useTextArea"] = true }, serializer)` → both true); `PropertyEditorAlias_Is_Package_Alias` (`Our.Umbraco.MultilanguageTextbox`); `DataEditor_Attribute_Has_Alias_And_Json_ValueType`.
- [ ] **Step 2: Run** → pass (no fixes expected; a failure is reported to Dave).
- [ ] **Step 3: Commit** `git commit -am "test: configuration and data editor tests"`

### Task 6: Integration tests

**Files:**
- Create: `src/test/Our.Umbraco.MultilanguageTextbox.Integration.Tests/` with the csproj, `GlobalSetup.cs`, `LocalServerMessenger.cs`, `appsettings.Tests.json` ported from OEmbed (refs the entry project), `PackageBootTests.cs`, `PublishedValueTests.cs`
- Create: `docs/upgrading.md`
- Modify: slnx `/test/`; the three workflows' Test step

All fixtures: `[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]`, inherit `UmbracoIntegrationTest` (as OEmbed).

- [ ] **Step 1: Write the tests.**
  - `PackageBootTests.Umbraco_Boots_With_Package`: runtime level `Run`; `PropertyEditorCollection` contains `Our.Umbraco.MultilanguageTextbox`.
  - `PublishedValueTests` setup: languages `nl-NL` (mandatory) and `fr-BE` via `ILanguageService` (en-US exists); data types **new** and **upgraded** kinds (Global Constraints) via `IDataTypeService`, configuration `{ isMandatoryLanguageRequired: true, useTextArea: true }` on the new kind; a content type `mltbTest` with properties `newKind`, `upgradedKind`; a media type `mltbImage` with property `altText` (new kind); publish content with `newKind` = en `Hello` / nl `Hallo`, `upgradedKind` = en `Legacy EN` only; save media with `altText` = nl `Alt NL` only. Read with the variation context set per culture (as OEmbed reads published content).
  - Tests: `New_Kind_Returns_Text_Per_Culture`; `Upgraded_Kind_Returns_Text_Per_Culture`; `HasValue_False_For_Culture_Without_Text` (upgradedKind under nl-NL, newKind under fr-BE); `Same_Item_Read_In_Two_Cultures_In_Sequence` (read `newKind` and `HasValue` under en-US, then nl-NL, then en-US on the same published item instance → `Hello`/`Hallo`/`Hello`) — Review Focus 2; `Media_Alt_Text_Per_Culture`; `Configuration_Round_Trips`; `DeliveryApi_Text_For_Culture` and `DeliveryApi_Null_For_Culture_Without_Text` — through `IApiPropertyRenderer.GetPropertyValue(property, false)` (not `GetDeliveryApiValue`, which bypasses the `HasValue` check) with the variation context set per culture.
- [ ] **Step 2: Run** `dotnet test src -c Release` → pass. If `Same_Item_Read_In_Two_Cultures_In_Sequence` fails, set the converter's cache level so it cannot share values across cultures (e.g. `PropertyCacheLevel.None`), re-run. Any other failure is a test mistake or a new bug to report to Dave.
- [ ] **Step 3: Write `docs/upgrading.md`** with a "18.1.0" section: `HasValue()` is false when the viewed language has no text; the Delivery API returns `null` (not `""`) for such a language and for an empty property; invalid stored JSON renders empty and logs a warning instead of throwing. Set `AssemblyVersion`/`VersionPrefix`/`InformationalVersion` to `18.1.0` and the `umbraco-package.json` `version` and `?v=` to `18.1.0`.
- [ ] **Step 4: Test step** in all three workflows → `dotnet test -c Release --no-restore --no-build /p:CollectCoverage=true /p:CoverletOutputFormat=cobertura`. **Commit, push, PR for stage 2**; CI green.
```
git commit -am "test: Umbraco integration tests for both data type kinds, cultures and the Delivery API"
```

---

## Stage 3 — Vitest and E2E

### Task 7: Vitest and the value module

**Files:**
- Modify: `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/package.json` (`"test": "vitest run"`, `vitest` `~5.0.5`, `@umbraco-cms/backoffice` `~18.3.2`)
- Create: `src/code/Our.Umbraco.MultilanguageTextbox.UI.Client/src/editor/value.ts`, `src/editor/value.test.ts`
- Modify: `src/editor/editor.ts` (use the module; types move to `value.ts`)

**Interfaces (in `value.ts`, no `@umbraco-cms/*` imports):**
- `export interface MultilanguageTextboxValueItem { culture: string; text: string; }`; `export type MultilanguageTextboxValue = MultilanguageTextboxValueItem[];`
- `export interface LanguageInfo { unique: string; name: string; isMandatory: boolean; }`
- `parseValue(raw: unknown): MultilanguageTextboxValue` — array → copy of items with string `culture`; JSON string of an array → parsed; anything else → `[]`.
- `getText(value: MultilanguageTextboxValue, culture: string): string` — case-insensitive culture match; `''` when absent or null.
- `setText(value, culture, text): MultilanguageTextboxValue` — new array; updates the matching entry (case-insensitive) or appends.
- `hasAnyText(value): boolean` — some trimmed text non-empty.
- `missingMandatoryLanguages(languages: LanguageInfo[], value): LanguageInfo[]` — mandatory languages whose trimmed text is empty.

- [ ] **Step 1: Write `value.test.ts`**: `parseValue_Array_Returns_Copy`, `parseValue_Json_String`, `parseValue_Empty_Inputs_Are_Empty` (`null`, `undefined`, `''`, `'[]'`), `parseValue_Invalid_Json_Is_Empty`, `getText_Matches_Culture_Case_Insensitively` (Review Focus 1), `getText_Unknown_Culture_Is_Empty` (Review Focus 5), `setText_Updates_Existing`, `setText_Appends_New`, `setText_Does_Not_Mutate`, `hasAnyText_Ignores_Whitespace` (Review Focus 3), `missingMandatoryLanguages_Lists_Empty_Mandatory_Only`.
- [ ] **Step 2: Run** `npm test` → fails (module missing).
- [ ] **Step 3: Implement `value.ts`; rewire `editor.ts`** (`#getTextFor`, `#onInput`, `#hasAnyValue`, `#missingMandatoryLanguages` delegate to it). Behaviour otherwise unchanged.
- [ ] **Step 4: Run** `npm test`, `npm run build` → pass. **Step 5:** add `npm test` before `npm run build` in all three workflows. **Commit** `git commit -am "test: Vitest and value module"`

### Task 8: Scenario database and test site

**Files:**
- Modify: `test-sites/Website-V18/Website-V18.csproj` (`Umbraco.Cms`, `Umbraco.Cms.DevelopmentMode.Backoffice` → `18.3.2`; keep `Clean` if it runs on 18.3.2, else switch to `Umbraco.TheStarterKit` 18.0.0 as OEmbed and record why in `CLAUDE.md` later), `Program.cs` (`.AddDeliveryApi()`), `appsettings.json` (`Umbraco:CMS:DeliveryApi: { "Enabled": true, "PublicAccess": true }`), `test-sites/Website-V18/.gitignore` (stop ignoring `*.sqlite.db`, keep `-shm`/`-wal`)
- Create: `.gitattributes` (`*.sqlite.db binary`)
- Create: `src/test/Our.Umbraco.MultilanguageTextbox.E2E/` — `package.json`, `playwright.config.ts`, `tsconfig.json`, `.env.example`, `.gitignore`, `tests/auth.setup.ts` ported from OEmbed (names changed, helpers `18.3.2`, URL `https://localhost:44350`), `scripts/seed.ts` (+ `"seed"` script)
- Create: `test-sites/Website-V18/Views/mltbTestPage.cshtml`
- Create (binary, committed): `test-sites/Website-V18/umbraco/Data/Umbraco.sqlite.db`

**Interfaces — the scenario every E2E test relies on (exact names):**
- Languages: `en-US` (default, mandatory), `nl-NL` (mandatory), `fr-BE` (not mandatory).
- Data types: `Multilanguage Textbox` (new kind), `Multilanguage Textbox (text area)` (new kind, `useTextArea` true), `Multilanguage Textbox (mandatory languages)` (new kind, `isMandatoryLanguageRequired` true), `Multilanguage Textbox (upgraded)` (upgraded kind).
- Media type `mltbImage` ("MLTB Image") with `altText` (`Multilanguage Textbox`); media `MLTB Image` with `altText` = nl-NL `Alt NL` only.
- Document type `mltbTestPage` ("MLTB Test Page"), allowed at root, template `mltbTestPage`, properties: `title` (`Multilanguage Textbox`), `intro` (text area), `requiredLanguages` (mandatory languages), `legacy` (upgraded), `empty` (`Multilanguage Textbox`), `mandatoryText` (`Multilanguage Textbox`, property mandatory), `image` (media picker, single).
- Published document `MLTB Test` at root with domains `/mltb-en` (en-US), `/mltb-nl` (nl-NL), `/mltb-fr` (fr-BE), so it renders at `/mltb-en/`, `/mltb-nl/`, `/mltb-fr/`. Values: `title` en `Hello` / nl `Hallo` / fr `Bonjour`; `intro` en `English intro`; `requiredLanguages` en `Required EN` / nl `Verplicht NL`; `legacy` en `Legacy EN` / nl `Oud NL`; `empty` none; `mandatoryText` en `Mandatory EN`; `image` → `MLTB Image`.
- The template renders, per property `p`, `<span id="p" data-has-value="@(Model.HasValue("p") ? "true" : "false")">@Model.Value<string>("p")</span>`, and for the image `<span id="altText" data-has-value="…">` from the picked media.
- If relative domains (`/mltb-nl`) do not route on 18.3.2, use the closest working Culture-and-Hostnames setup, keep the three URLs as the contract if possible, and record the choice in this plan and later `CLAUDE.md`.

- [ ] **Step 1: Write `seed.ts`** with `ApiHelpers` (port OEmbed's seed structure): languages, the four data types (the upgraded one with editor alias and UI alias both `Our.Umbraco.MultilanguageTextbox`), template with the view content, media type, media, document type, document, domains, publish. It refuses to run if `MLTB Test` exists; it publishes the starter kit home first (OEmbed's reason).
- [ ] **Step 2: Build the database** following OEmbed's `CLAUDE.md` "Rebuilding the scenario database" steps with this repo's names (fresh unattended install, wait for `"serverStatus":"Run"`, `npx playwright test --project setup`, `npm run seed`, stop, WAL checkpoint).
- [ ] **Step 3: Verify** with the site restarted: `/mltb-nl/` has `#title` `Hallo`, `#intro` empty with `data-has-value="false"`, `#altText` `Alt NL`; `/mltb-en/` has `#title` `Hello`, `#altText` `data-has-value="false"`; `/umbraco/delivery/api/v2/content/item/<id>` with `Accept-Language: fr-BE` has `"title":"Bonjour"` and `"intro":null`.
- [ ] **Step 4: Discard runtime noise** (OEmbed's `CLAUDE.md` commands), `git add` the exact `.sqlite.db` path, the view, the E2E project and configs. **Commit** `git commit -m "test: E2E project and committed scenario database"`

### Task 9: E2E tests and E2E in CI

**Files:**
- Create: `src/test/Our.Umbraco.MultilanguageTextbox.E2E/tests/frontend.spec.ts`, `delivery-api.spec.ts`, `data-type.spec.ts`, `editor.spec.ts`
- Modify: `.github/workflows/pr-validation.yml`

Rule: tests never modify `MLTB Test`, `MLTB Image` or the four seeded data types; tests that change data create their own document or data type in `beforeEach` and delete it in `afterEach`. No retries, no fixed sleeps.

- [ ] **Step 1: Write the tests** (each must pass against today's client; stage 4 changes what it needs to):
  - `frontend.spec.ts`: `title_per_culture` (en/nl/fr); `empty_culture_has_no_value` (`/mltb-fr/` `#intro` and `#legacy` `data-has-value="false"`); `upgraded_kind_renders`; `media_alt_text_per_culture`.
  - `delivery-api.spec.ts`: `text_for_accept_language`; `null_for_culture_without_text`.
  - `data-type.spec.ts`: `settings_show_both_toggles`; `toggle_settings_and_save` (own data type).
  - `editor.spec.ts`: `one_field_per_language` (three labelled fields); `text_area_for_text_area_data_type`; `type_and_save_keeps_each_culture` (own document; API value has each culture's text); `upgraded_data_type_opens_and_saves`; `mandatory_property_blocks_publish_when_all_empty`; `mandatory_languages_named_and_block_publish` (own document, only en filled in `requiredLanguages` → message names `Dutch`, not published).
- [ ] **Step 2: Run** `npm run test:e2e` twice in a row against the local site → pass both times.
- [ ] **Step 3: Port OEmbed's E2E steps into `pr-validation.yml`** (install, Chromium, dev cert, start the site with `--no-build -c Release --launch-profile Website-V18`, wait for `"serverStatus":"Run"`, run, upload results and site log on failure); credentials as env vars from the test site's values. Beta and release do not run E2E (as OEmbed).
- [ ] **Step 4: Commit, push, PR for stage 3**; CI green.
```
git commit -am "test: E2E tests for front end, Delivery API, data type and editor; E2E in PR validation"
```

---

## Stage 4 — Client improvements

### Task 10: Empty value, read-only and validation without private API

**Files:**
- Modify: `src/editor/value.ts`, `src/editor/value.test.ts`, `src/editor/editor.ts`, `src/test/.../tests/editor.spec.ts`

**Interfaces:**
- `value.ts`: `toStoredValue(value: MultilanguageTextboxValue): MultilanguageTextboxValue | undefined` — `undefined` when `hasAnyText` is false, otherwise the value unchanged.
- `editor.ts`: `@property({ type: Boolean, reflect: true }) readonly = false`.

- [ ] **Step 1: Write tests**: Vitest `toStoredValue_All_Empty_Is_Undefined`, `toStoredValue_All_Whitespace_Is_Undefined` (Review Focus 3), `toStoredValue_Keeps_Value_With_Text`. E2E `clearing_every_language_stores_nothing` (own document: fill, save, clear all, save → API value has no `title` / null), `read_only_fields_cannot_be_edited` (own user in an own user group whose granular document property value permission for `mltbTestPage` › `title` is read but not write, created via `umbracoApi`; logged in as that user, the three `title` fields have `readonly` and typing changes nothing).
- [ ] **Step 2: Run** → fail.
- [ ] **Step 3: Implement**: `#onInput` sets `this.value = toStoredValue(setText(...))`; inputs get `?readonly=${this.readonly}` and no input handler fires changes when read-only; replace the `_runValidators` cast with the form control mixin's public re-validation API in `@umbraco-cms/backoffice` 18.3.2 (read its `.d.ts`). If no public API exists, keep the call in one private method with a comment saying why, and tell Dave in the PR.
- [ ] **Step 4: Run** `npm test`, `npm run build`, `npm run test:e2e` → pass. **Commit** `git commit -am "fix: store nothing when every language is empty; read-only; public validation API"`

### Task 11: Localisation

**Files:**
- Create: `src/lang/en.ts`, `src/lang/nl.ts`, `src/lang/manifests.ts`
- Modify: `src/manifests.ts`, `src/editor/manifests.ts`, `src/editor/editor.ts`, `editor.spec.ts`

**Interfaces:**
- Localization manifests (`type: 'localization'`, `meta.culture` `en` and `nl`) under section `multilanguageTextbox` with keys `loadingLanguages`, `mandatoryLanguagesMissing` (`%0%` = comma-separated language names), `settingMandatoryLanguagesLabel`, `settingMandatoryLanguagesDescription`, `settingUseTextAreaLabel`, `settingUseTextAreaDescription`. English values are today's strings.
- `editor.ts`: `mandatoryMessage` defaults to Umbraco's `UMB_VALIDATION_EMPTY_LOCALIZATION_KEY`; other strings via `this.localize.term(...)`; settings labels/descriptions in the manifest as `#multilanguageTextbox_...`.

- [ ] **Step 1: Write E2E** `labels_in_dutch_for_dutch_user` (own user with UI language `nl` via `umbracoApi`; data type settings and the missing-languages message show the Dutch strings). Run → fail.
- [ ] **Step 2: Implement.** Run `npm test`, `npm run build`, `npm run test:e2e` → pass; English tests unchanged.
- [ ] **Step 3: Commit** `git commit -am "feat: English and Dutch localisation of the editor"`

### Task 12: Version drift, clean-up, formatting

**Files:**
- Modify: `public/umbraco-package.json`, `package.json`, `src/.editorconfig`, all client `.ts`, `.github/scripts/check-package.ps1`

- [ ] **Step 1: Version drift**: `check-package.ps1` reads `VersionPrefix` from `src/Directory.Build.props` and fails when the packed `umbraco-package.json` `version` or the `?v=` of its entry point `js` differs (port OEmbed's check, extended for `?v=`). Prove it: set the JSON to `0.0.1`, pack, run → fails; restore → passes.
- [ ] **Step 2: Clean-up**: drop the direct `lit` dependency (imports come from `@umbraco-cms/backoffice/external/lit`); dead code; add `[*.ts]` `indent_style = tab`, `indent_size = 2` to `src/.editorconfig` and reformat the client.
- [ ] **Step 3: Run** `npm test`, `npm run build`, `dotnet pack` + `check-package.ps1`, `npm run test:e2e` → pass. **Commit, push, PR for stage 4**; CI green.
```
git commit -am "chore: check umbraco-package.json version; drop lit dependency; formatting"
```

---

## Stage 5 — Docs, README, marketplace, CLAUDE.md

### Task 13: Doc link check

**Files:**
- Create: `.github/scripts/check-doc-links.ps1`, `.github/scripts/tests/check-doc-links.tests.ps1` (port OEmbed's; scope `docs/**/*.md` excluding `docs/superpowers/`, `README.md`, `src/assets/readme.md`)
- Modify: `pr-validation.yml` (self-test, then the check)

- [ ] **Step 1:** self-test passes (its broken-link fixture is reported). **Step 2:** run the check; fix `docs/upgrading.md` links if any. **Step 3: Commit** `git commit -am "ci: documentation link check"`

### Task 14: Docs, README, NuGet readme, marketplace, CLAUDE.md

**Files:**
- Create: `docs/README.md`, `docs/getting-started.md`, `docs/configuration.md`, `docs/rendering.md`, `docs/delivery-api.md`; expand `docs/upgrading.md`
- Create: `src/assets/readme.md`; modify `src/Directory.Build.props` (`PackageReadmeFile` `readme.md` from `$(MSBuildThisFileDirectory)assets/readme.md`); `check-package.ps1` requires `readme.md` in all three
- Modify: `README.md`, `umbraco-marketplace.json`, `CONTRIBUTING.md`; create `CLAUDE.md`

Content (facts; wording is the builder's):
- `getting-started.md`: install `Our.Umbraco.MultiLanguageTextbox`; `.Core` alone for projects that render but don't host the backoffice; create a data type "Multilanguage Textbox"; supported Umbraco `18.x`.
- `configuration.md`: `isMandatoryLanguageRequired` (only when the property itself is not mandatory; every mandatory language needs text) and `useTextArea`; a mandatory property needs text in at least one language.
- `rendering.md`: `@Model.Value<string>("alias")` / Models Builder give the text of the language being viewed, `""` when none; `HasValue("alias")` is false when that language has no text; no fallback to the default language; media alt text example.
- `delivery-api.md`: the property is a string for the requested culture (`Accept-Language`), `null` when that culture has no text.
- `upgrading.md`: from Umbraco 13 (data types keep working; the two kinds); this version's behaviour changes (Tasks 4, 6, 10, 11).
- `README.md`: PR validation badge, NuGet and MyGet badges; no AppVeyor or our.umbraco.com; short usage; link to `docs/`.
- `umbraco-marketplace.json`: `DocumentationUrl` → `docs/README.md` on GitHub; `DiscussionForumUrl` → the GitHub issues or discussions URL. `CONTRIBUTING.md`: drop the our.umbraco.com support link.
- `CLAUDE.md` (model: OEmbed's): overview and stable contracts; branches (`develop`/`master`, `v17/*`, `v13/*`), trusted publishing; layout; commands; the test site; the scenario (Task 8 names) and how to rebuild it; discarding runtime noise; packing facts; conventions; "a behaviour change updates the docs in the same change"; specs and plans list.

- [ ] **Step 1: Write the files.** **Step 2: Run** `check-doc-links.ps1` → pass; `dotnet pack` + `check-package.ps1` → pass. **Step 3: Commit, push, PR for stage 5**; CI green.
```
git commit -am "docs: public documentation, README, NuGet readme, marketplace and CLAUDE.md"
```
