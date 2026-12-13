import { expect, type Locator, type Page } from '@playwright/test';
import { test, type ApiHelpers } from '@umbraco-cms/acceptance-test-helpers';

// The Multilanguage Textbox data type configuration in the Settings section (logged in through auth.setup.ts).
//
// The seeded data types (scripts/seed.ts) are only read. The test that saves works on its own data type,
// created in beforeEach and deleted in afterEach.

const PACKAGE_ALIAS = 'Our.Umbraco.MultilanguageTextbox';
const PLAIN_JSON_ALIAS = 'Umbraco.Plain.Json';
const SEEDED_MANDATORY_LANGUAGES = 'Multilanguage Textbox (mandatory languages)';
const SEEDED_TEXT_AREA = 'Multilanguage Textbox (text area)';
const OWN_DATA_TYPE = 'MLTB E2E data type';

const SETTINGS = ['isMandatoryLanguageRequired', 'useTextArea'] as const;
type Setting = (typeof SETTINGS)[number];

function toggle(page: Page, alias: Setting): Locator {
	return page.getByTestId(`property:${alias}`).locator('uui-toggle');
}

/** Opens the data type workspace and waits until both settings are shown. */
async function openDataType(page: Page, id: string): Promise<void> {
	await page.goto(`/umbraco/section/settings/workspace/data-type/edit/${id}`);
	for (const alias of SETTINGS) {
		await expect(toggle(page, alias)).toBeVisible({ timeout: 30_000 });
	}
}

/** The stored value of a setting, read through the Management API. */
async function storedSetting(umbracoApi: ApiHelpers, id: string, alias: Setting): Promise<unknown> {
	const dataType = await umbracoApi.dataType.get(id);
	return dataType.values.find((v: { alias: string }) => v.alias === alias)?.value;
}

test('settings_show_both_toggles', async ({ page, umbracoApi }) => {
	for (const [name, mandatoryLanguages, textArea] of [
		[SEEDED_MANDATORY_LANGUAGES, true, false],
		[SEEDED_TEXT_AREA, false, true],
	] as const) {
		const dataType = await umbracoApi.dataType.getByName(name);
		await openDataType(page, dataType.id);

		await expect(toggle(page, 'isMandatoryLanguageRequired'), name).toHaveJSProperty('checked', mandatoryLanguages);
		await expect(toggle(page, 'useTextArea'), name).toHaveJSProperty('checked', textArea);
	}
});

test.describe('own data type', () => {
	let dataTypeId: string;

	test.beforeEach(async ({ umbracoApi }) => {
		await umbracoApi.dataType.ensureNameNotExists(OWN_DATA_TYPE);
		// The helper types every configuration value as a string; these are booleans.
		dataTypeId = await umbracoApi.dataType.create(OWN_DATA_TYPE, PLAIN_JSON_ALIAS, PACKAGE_ALIAS, [
			{ alias: 'isMandatoryLanguageRequired', value: false as unknown as string },
			{ alias: 'useTextArea', value: false as unknown as string },
		]);
		expect(dataTypeId).toBeTruthy();
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.dataType.ensureNameNotExists(OWN_DATA_TYPE);
	});

	test('toggle_settings_and_save', async ({ page, umbracoApi }) => {
		await openDataType(page, dataTypeId);
		for (const alias of SETTINGS) {
			await expect(toggle(page, alias)).toHaveJSProperty('checked', false);
			await toggle(page, alias).click();
			await expect(toggle(page, alias)).toHaveJSProperty('checked', true);
		}

		// Wait for the update whatever its status (at most 15 s), then assert it succeeded, so a failed or hung Save
		// names its status or the wait instead of ending in the test timeout.
		const saved = page.waitForResponse(
			(response) =>
				response.request().method() === 'PUT' &&
				response.url().endsWith(`/umbraco/management/api/v1/data-type/${dataTypeId}`),
			{ timeout: 15_000 },
		);
		await page.getByTestId('workspace-action:Umb.WorkspaceAction.DataType.Save').click();
		const response = await saved;
		expect(response.ok(), `Save answered ${response.status()} ${response.statusText()}`).toBe(true);

		for (const alias of SETTINGS) {
			await expect.poll(() => storedSetting(umbracoApi, dataTypeId, alias), alias).toBe(true);
		}

		// The workspace shows the saved values after a reload.
		await page.reload();
		for (const alias of SETTINGS) {
			await expect(toggle(page, alias)).toHaveJSProperty('checked', true);
		}
	});
});
