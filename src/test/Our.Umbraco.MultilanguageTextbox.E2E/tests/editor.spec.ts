import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import {
	ConstantHelper,
	test,
	UiHelpers,
	UserGroupBuilder,
	type ApiHelpers,
} from '@umbraco-cms/acceptance-test-helpers';
import { randomUUID } from 'crypto';

// The Multilanguage Textbox property editor in the document workspace (logged in through auth.setup.ts).
//
// Read-only tests open the seeded "MLTB Test" document (scripts/seed.ts). Tests that save or publish create their
// own mltbTestPage document in beforeEach and delete it in afterEach, so the seeded scenario never changes.
// A field is found through its language's label (the language names of the scenario: "English (United States)",
// "Dutch (Netherlands)" and "French (Belgium)").

const SEEDED_DOCUMENT = 'MLTB Test';
const DOCUMENT_TYPE = 'MLTB Test Page';
const EDITOR = 'multilanguage-textbox-editor-ui';

const LANGUAGES = [
	{ culture: 'en-US', name: 'English' },
	{ culture: 'nl-NL', name: 'Dutch' },
	{ culture: 'fr-BE', name: 'French' },
] as const;

type Text = { culture: string; text: string };
const texts = (values: Record<string, string>): Text[] =>
	Object.entries(values).map(([culture, text]) => ({ culture, text }));

function property(page: Page, alias: string): Locator {
	return page.getByTestId(`property:${alias}`);
}

/** The field (uui-input or uui-textarea) of one language in a property, found through its label. */
function field(page: Page, alias: string, languageName: string): Locator {
	return property(page, alias)
		.locator(EDITOR)
		.locator('uui-form-layout-item')
		.filter({ has: page.locator('uui-label', { hasText: languageName }) })
		.locator('uui-input, uui-textarea');
}

/**
 * Opens a document and waits until the workspace has its data in the editors (not only the fields rendered) before a
 * test types: typing straight after the fields appeared occasionally lost one culture's text before Save. Every
 * document opened here (the seeded one and the own ones) holds requiredLanguages en-US "Required EN".
 */
async function openDocument(page: Page, id: string): Promise<void> {
	await page.goto(`/umbraco/section/content/workspace/document/edit/${id}`);
	await expect(property(page, 'title').locator(EDITOR).locator('uui-input')).toHaveCount(LANGUAGES.length, {
		timeout: 30_000,
	});
	await expect(field(page, 'requiredLanguages', 'English')).toHaveJSProperty('value', 'Required EN');
}

/** Creates an unpublished mltbTestPage document with these values; returns its id. */
async function createDocument(umbracoApi: ApiHelpers, name: string, values: Record<string, Text[]>): Promise<string> {
	await umbracoApi.document.ensureNameNotExists(name);
	const documentType = await umbracoApi.documentType.getByName(DOCUMENT_TYPE);
	const id = await umbracoApi.document.create({
		id: randomUUID(),
		parent: null,
		documentType: { id: documentType.id },
		template: null,
		variants: [{ culture: null, segment: null, name }],
		values: Object.entries(values).map(([alias, value]) => ({ alias, value, culture: null, segment: null })),
	});
	expect(id).toBeTruthy();
	return id;
}

/**
 * Clicks Save and waits for the document update (whatever its status, at most 15 s), then asserts it succeeded, so a
 * failed or hung Save names its status or the wait instead of ending in the test timeout.
 */
async function save(page: Page, id: string): Promise<void> {
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === 'PUT' &&
			response.url().endsWith(`/umbraco/management/api/v1/document/${id}`),
		{ timeout: 15_000 },
	);
	await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.Save').click();
	const response = await saved;
	expect(response.ok(), `Save answered ${response.status()} ${response.statusText()}`).toBe(true);
}

/** The stored value of a property, read through the Management API, sorted by culture. */
async function stored(umbracoApi: ApiHelpers, id: string, alias: string): Promise<Text[]> {
	const document = await umbracoApi.document.get(id);
	const value: Text[] = document.values.find((v: { alias: string }) => v.alias === alias)?.value ?? [];
	return [...value].sort((a, b) => a.culture.localeCompare(b.culture));
}

/** The raw stored value of a property (null when the document has no value for it), read through the Management API. */
async function storedRaw(umbracoApi: ApiHelpers, id: string, alias: string): Promise<unknown> {
	const document = await umbracoApi.document.get(id);
	return document.values.find((v: { alias: string }) => v.alias === alias)?.value ?? null;
}

const sorted = (values: Text[]) => [...values].sort((a, b) => a.culture.localeCompare(b.culture));

/** The validation message Umbraco shows under a property (empty when the property is valid). */
function validationMessage(page: Page, alias: string): Locator {
	return property(page, alias).locator('umb-property-layout umb-form-validation-message #messages');
}

// Values that make an own document valid: mandatoryText is a mandatory property, and requiredLanguages needs
// every mandatory language (en-US and nl-NL).
const validValues = {
	mandatoryText: texts({ 'en-US': 'Mandatory EN' }),
	requiredLanguages: texts({ 'en-US': 'Required EN', 'nl-NL': 'Verplicht NL' }),
};

test.describe('seeded document', () => {
	test.beforeEach(async ({ umbracoApi, page }) => {
		await openDocument(page, (await umbracoApi.document.getByName(SEEDED_DOCUMENT)).id);
	});

	test('one_field_per_language', async ({ page }) => {
		const editor = property(page, 'title').locator(EDITOR);
		await expect(editor.locator('uui-input')).toHaveCount(3);
		await expect(editor.locator('uui-label')).toHaveCount(3);

		for (const [name, text] of [
			['English', 'Hello'],
			['Dutch', 'Hallo'],
			['French', 'Bonjour'],
		]) {
			await expect(field(page, 'title', name), name).toHaveCount(1);
			await expect(field(page, 'title', name), name).toHaveJSProperty('value', text);
		}
	});

	test('text_area_for_text_area_data_type', async ({ page }) => {
		const editor = property(page, 'intro').locator(EDITOR);
		await expect(editor.locator('uui-textarea')).toHaveCount(3);
		await expect(editor.locator('uui-input')).toHaveCount(0);

		await expect(field(page, 'intro', 'English')).toHaveJSProperty('value', 'English intro');
		await expect(field(page, 'intro', 'Dutch')).toHaveJSProperty('value', '');
		await expect(field(page, 'intro', 'French')).toHaveJSProperty('value', '');
	});
});

test.describe('own document', () => {
	const OWN_DOCUMENT = 'MLTB E2E editor';
	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		documentId = await createDocument(umbracoApi, OWN_DOCUMENT, validValues);
		await openDocument(page, documentId);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
	});

	test('type_and_save_keeps_each_culture', async ({ page, umbracoApi }) => {
		const typed = { 'en-US': 'E2E title EN', 'nl-NL': 'E2E titel NL', 'fr-BE': 'E2E titre FR' };
		for (const { culture, name } of LANGUAGES) {
			await field(page, 'title', name).locator('input').fill(typed[culture]);
		}

		await save(page, documentId);
		await expect.poll(() => stored(umbracoApi, documentId, 'title')).toEqual(sorted(texts(typed)));

		// The editor shows each culture's saved text after a reload.
		await page.reload();
		for (const { culture, name } of LANGUAGES) {
			await expect(field(page, 'title', name)).toHaveJSProperty('value', typed[culture]);
		}
	});

	test('upgraded_data_type_opens_and_saves', async ({ page, umbracoApi }) => {
		// legacy uses the upgraded data type kind (editor alias and UI alias both Our.Umbraco.MultilanguageTextbox).
		const editor = property(page, 'legacy').locator(EDITOR);
		await expect(editor.locator('uui-input')).toHaveCount(3);

		await field(page, 'legacy', 'English').locator('input').fill('Legacy E2E EN');
		await field(page, 'legacy', 'French').locator('input').fill('Legacy E2E FR');

		await save(page, documentId);
		await expect
			.poll(() => stored(umbracoApi, documentId, 'legacy'))
			.toEqual(sorted(texts({ 'en-US': 'Legacy E2E EN', 'fr-BE': 'Legacy E2E FR' })));

		await page.reload();
		await expect(field(page, 'legacy', 'English')).toHaveJSProperty('value', 'Legacy E2E EN');
		await expect(field(page, 'legacy', 'Dutch')).toHaveJSProperty('value', '');
		await expect(field(page, 'legacy', 'French')).toHaveJSProperty('value', 'Legacy E2E FR');
	});

	test('clearing_every_language_stores_nothing', async ({ page, umbracoApi }) => {
		const typed = { 'en-US': 'Clear me EN', 'nl-NL': 'Wis mij NL', 'fr-BE': 'Efface-moi FR' };
		for (const { culture, name } of LANGUAGES) {
			await field(page, 'title', name).locator('input').fill(typed[culture]);
		}
		await save(page, documentId);
		await expect.poll(() => stored(umbracoApi, documentId, 'title')).toEqual(sorted(texts(typed)));

		// Clear every language (the last one to only spaces, which counts as empty) and save again.
		await field(page, 'title', 'English').locator('input').fill('');
		await field(page, 'title', 'Dutch').locator('input').fill('');
		await field(page, 'title', 'French').locator('input').fill('   ');
		await save(page, documentId);

		// Nothing is stored: no value for title, not an array of empty texts.
		await expect.poll(() => storedRaw(umbracoApi, documentId, 'title')).toBeNull();

		await page.reload();
		for (const { name } of LANGUAGES) {
			await expect(field(page, 'title', name)).toHaveJSProperty('value', '');
		}
	});
});

test.describe('own document without the mandatory property', () => {
	const OWN_DOCUMENT = 'MLTB E2E mandatory';
	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		// The Management API saves a document with an empty mandatory property.
		documentId = await createDocument(umbracoApi, OWN_DOCUMENT, { requiredLanguages: validValues.requiredLanguages });
		await openDocument(page, documentId);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
	});

	test('mandatory_property_blocks_publish_when_all_empty', async ({ page, umbracoApi }) => {
		for (const { name } of LANGUAGES) {
			await expect(field(page, 'mandatoryText', name)).toHaveJSProperty('value', '');
		}

		await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.SaveAndPublish').click();

		// Umbraco's own required UI: the property layout is marked invalid and its validation message is filled.
		await expect(property(page, 'mandatoryText').locator('umb-property-layout')).toHaveAttribute('invalid', '');
		await expect(validationMessage(page, 'mandatoryText')).toHaveText(/\S/);
		// The other properties are valid.
		await expect(validationMessage(page, 'title')).not.toHaveText(/\S/);
		await expect(validationMessage(page, 'requiredLanguages')).not.toHaveText(/\S/);

		expect(await umbracoApi.document.isDocumentPublished(documentId)).toBe(false);
	});
});

test.describe('own document with a missing mandatory language', () => {
	const OWN_DOCUMENT = 'MLTB E2E mandatory languages';
	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		// requiredLanguages has en-US only: nl-NL (mandatory) is missing, fr-BE is not mandatory.
		documentId = await createDocument(umbracoApi, OWN_DOCUMENT, {
			mandatoryText: validValues.mandatoryText,
			requiredLanguages: texts({ 'en-US': 'Required EN' }),
		});
		await openDocument(page, documentId);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
	});

	test('mandatory_languages_named_and_block_publish', async ({ page, umbracoApi }) => {
		await expect(field(page, 'requiredLanguages', 'English')).toHaveJSProperty('value', 'Required EN');

		await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.SaveAndPublish').click();

		await expect(property(page, 'requiredLanguages').locator('umb-property-layout')).toHaveAttribute('invalid', '');
		// The message names the missing mandatory language, not the filled one nor the optional one.
		const message = validationMessage(page, 'requiredLanguages');
		await expect(message).toContainText('Dutch');
		await expect(message).not.toContainText('English');
		await expect(message).not.toContainText('French');
		await expect(validationMessage(page, 'mandatoryText')).not.toHaveText(/\S/);

		expect(await umbracoApi.document.isDocumentPublished(documentId)).toBe(false);
	});
});

test.describe('user with Dutch as backoffice language', () => {
	const USER_GROUP = 'MLTB E2E Dutch';
	const USER_NAME = 'MLTB E2E Dutch user';
	const USER_EMAIL = 'mltb-e2e-dutch@example.com';
	const OWN_DOCUMENT = 'MLTB E2E Dutch';
	const SEEDED_MANDATORY_LANGUAGES = 'Multilanguage Textbox (mandatory languages)';
	// The package's Dutch strings (src/lang/nl.ts of the client).
	const NL = {
		mandatoryLanguagesMissing: 'De volgende verplichte taal/talen zijn vereist:',
		settingMandatoryLanguagesLabel: 'Verplichte taal/talen vereisen',
		settingMandatoryLanguagesDescription:
			'Maak de verplichte taal/talen vereist. Geldt alleen als de eigenschap niet als verplicht is gemarkeerd.',
		settingUseTextAreaLabel: 'Tekstgebied gebruiken',
		settingUseTextAreaDescription: 'Gebruik een tekstgebied in plaats van een tekstinvoerveld.',
	};
	let context: BrowserContext | undefined;
	let page: Page;
	let documentId: string;

	test.beforeEach(async ({ umbracoApi, browser, baseURL }) => {
		await umbracoApi.userGroup.ensureNameNotExists(USER_GROUP);

		// requiredLanguages has en-US only: nl-NL (mandatory) is missing.
		documentId = await createDocument(umbracoApi, OWN_DOCUMENT, {
			mandatoryText: validValues.mandatoryText,
			requiredLanguages: texts({ 'en-US': 'Required EN' }),
		});

		// A group with the content and settings sections that may read, update and publish documents.
		const userGroup = new UserGroupBuilder()
			.withName(USER_GROUP)
			.addSection(ConstantHelper.sectionAliases.content)
			.addSection(ConstantHelper.sectionAliases.settings)
			.withDocumentRootAccess(true)
			.withHasAccessToAllLanguages(true)
			.addFallbackPermission()
			.withReadDocumentPermission(true)
			.withUpdateDocumentPermission(true)
			.withPublishDocumentPermission(true)
			.withReadPropertyValueDocumentPermission(true)
			.withWritePropertyValueDocumentPermission(true)
			.done()
			.build();
		const userGroupId = await umbracoApi.userGroup.create(userGroup);

		// A user in only that group, with Dutch as backoffice language and a password generated for this test run.
		// Umbraco does not delete a user that has logged in, so afterEach disables it and a later run enables it again.
		const password = `${randomUUID()}-Aa1!`;
		const existing = await umbracoApi.user.getByName(USER_NAME);
		let userId: string;
		if (existing) {
			userId = existing.id;
			expect((await umbracoApi.user.enable([userId])).ok(), 'enable user').toBe(true);
		} else {
			userId = await umbracoApi.user.createDefaultUser(USER_NAME, USER_EMAIL, [userGroupId]);
		}
		const user = await umbracoApi.user.get(userId);
		const updated = await umbracoApi.user.update(userId, {
			email: user.email,
			userName: user.userName,
			name: user.name,
			languageIsoCode: 'nl-NL',
			userGroupIds: [{ id: userGroupId }],
			documentStartNodeIds: [],
			hasDocumentRootAccess: false,
			mediaStartNodeIds: [],
			hasMediaRootAccess: false,
		});
		expect(updated.ok(), `user update answered ${updated.status()}`).toBe(true);
		const passwordSet = await umbracoApi.user.updatePassword(userId, password);
		expect(passwordSet.ok(), `change-password answered ${passwordSet.status()}`).toBe(true);

		// Log in as that user in a fresh browser context (no admin storage state).
		context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, storageState: undefined });
		page = await context.newPage();
		const umbracoUi = new UiHelpers(page);
		await umbracoUi.goToBackOffice();
		await umbracoUi.login.enterEmail(USER_EMAIL);
		await umbracoUi.login.enterPassword(password);
		await umbracoUi.login.clickLoginButton();
		await expect(page.locator('umb-backoffice-header')).toBeVisible({ timeout: 30_000 });
	});

	test.afterEach(async ({ umbracoApi }) => {
		await context?.close();
		context = undefined;
		await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
		// Delete the user; Umbraco refuses once it has logged in, then it is disabled (no further logins).
		const user = await umbracoApi.user.getByName(USER_NAME);
		if (user && !(await umbracoApi.user.delete(user.id)).ok()) {
			expect((await umbracoApi.user.disable([user.id])).ok(), 'disable user').toBe(true);
		}
		await umbracoApi.userGroup.ensureNameNotExists(USER_GROUP);
	});

	test('labels_in_dutch_for_dutch_user', async ({ umbracoApi }) => {
		// The data type settings show the Dutch labels and descriptions.
		const dataType = await umbracoApi.dataType.getByName(SEEDED_MANDATORY_LANGUAGES);
		await page.goto(`/umbraco/section/settings/workspace/data-type/edit/${dataType.id}`);
		for (const [alias, label, description] of [
			['isMandatoryLanguageRequired', NL.settingMandatoryLanguagesLabel, NL.settingMandatoryLanguagesDescription],
			['useTextArea', NL.settingUseTextAreaLabel, NL.settingUseTextAreaDescription],
		]) {
			const setting = page.getByTestId(`property:${alias}`);
			await expect(setting.locator('uui-toggle'), alias).toBeVisible({ timeout: 30_000 });
			await expect(setting.locator('umb-property-layout #label'), alias).toHaveText(label);
			await expect(setting.locator('umb-property-layout #description'), alias).toHaveText(description);
		}

		// The missing mandatory languages message is in Dutch and names the missing language.
		await openDocument(page, documentId);
		await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.SaveAndPublish').click();
		await expect(property(page, 'requiredLanguages').locator('umb-property-layout')).toHaveAttribute('invalid', '');
		const message = validationMessage(page, 'requiredLanguages');
		await expect(message).toContainText(`${NL.mandatoryLanguagesMissing} Dutch`);
		await expect(message).not.toContainText('English');
		await expect(message).not.toContainText('French');

		expect(await umbracoApi.document.isDocumentPublished(documentId)).toBe(false);
	});
});

test.describe('user without write access to the property', () => {
	const USER_GROUP = 'MLTB E2E read-only title';
	const USER_NAME = 'MLTB E2E read-only user';
	const USER_EMAIL = 'mltb-e2e-readonly@example.com';
	let context: BrowserContext | undefined;
	let page: Page;

	test.beforeEach(async ({ umbracoApi, browser, baseURL }) => {
		await umbracoApi.userGroup.ensureNameNotExists(USER_GROUP);

		// A group that may read and update documents and every property value, except mltbTestPage > title, whose
		// granular property value permission is read without write.
		const documentType = await umbracoApi.documentType.getByName(DOCUMENT_TYPE);
		const titleProperty = documentType.properties.find((p: { alias: string }) => p.alias === 'title');
		expect(titleProperty?.id).toBeTruthy();
		const userGroup = new UserGroupBuilder()
			.withName(USER_GROUP)
			.addSection(ConstantHelper.sectionAliases.content)
			.withDocumentRootAccess(true)
			.withHasAccessToAllLanguages(true)
			.addFallbackPermission()
			.withReadDocumentPermission(true)
			.withUpdateDocumentPermission(true)
			.withReadPropertyValueDocumentPermission(true)
			.withWritePropertyValueDocumentPermission(true)
			.done()
			.addPermissions()
			.addPropertyValuePermission()
			.withDocumentTypeId(documentType.id)
			.withPropertyTypeId(titleProperty.id)
			.addVerbs()
			.withReadPropertyValueDocumentPermission(true)
			.withWritePropertyValueDocumentPermission(false)
			.done()
			.done()
			.done()
			.build();
		const userGroupId = await umbracoApi.userGroup.create(userGroup);

		// A user in only that group, with a password generated for this test run. Umbraco does not delete a user that
		// has logged in (CannotDeleteUserWithLoginHistory), so afterEach disables it and a later run enables it again.
		const password = `${randomUUID()}-Aa1!`;
		const existing = await umbracoApi.user.getByName(USER_NAME);
		let userId: string;
		if (existing) {
			userId = existing.id;
			expect((await umbracoApi.user.enable([userId])).ok(), 'enable user').toBe(true);
			expect((await umbracoApi.user.setUserGroups([userId], [userGroupId])).ok(), 'set user groups').toBe(true);
		} else {
			userId = await umbracoApi.user.createDefaultUser(USER_NAME, USER_EMAIL, [userGroupId]);
		}
		const passwordSet = await umbracoApi.user.updatePassword(userId, password);
		expect(passwordSet.ok(), `change-password answered ${passwordSet.status()}`).toBe(true);

		// Log in as that user in a fresh browser context (no admin storage state).
		context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, storageState: undefined });
		page = await context.newPage();
		const umbracoUi = new UiHelpers(page);
		await umbracoUi.goToBackOffice();
		await umbracoUi.login.enterEmail(USER_EMAIL);
		await umbracoUi.login.enterPassword(password);
		await umbracoUi.login.clickLoginButton();
		await expect(page.locator('umb-backoffice-header')).toBeVisible({ timeout: 30_000 });

		await openDocument(page, (await umbracoApi.document.getByName(SEEDED_DOCUMENT)).id);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await context?.close();
		context = undefined;
		// Delete the user; Umbraco refuses once it has logged in, then it is disabled (no further logins).
		const user = await umbracoApi.user.getByName(USER_NAME);
		if (user && !(await umbracoApi.user.delete(user.id)).ok()) {
			expect((await umbracoApi.user.disable([user.id])).ok(), 'disable user').toBe(true);
		}
		await umbracoApi.userGroup.ensureNameNotExists(USER_GROUP);
	});

	test('read_only_fields_cannot_be_edited', async () => {
		await expect(property(page, 'title').locator(EDITOR)).toHaveAttribute('readonly', '');

		for (const [name, text] of [
			['English', 'Hello'],
			['Dutch', 'Hallo'],
			['French', 'Bonjour'],
		]) {
			const titleField = field(page, 'title', name);
			await expect(titleField, name).toHaveAttribute('readonly', '');
			await expect(titleField.locator('input'), name).toHaveAttribute('readonly', '');

			// Clicking into the field works (the editor supports read-only, so umb-property draws no overlay over it), but
			// typing changes nothing.
			await titleField.locator('input').click();
			await page.keyboard.type(' typed');
			await expect(titleField, name).toHaveJSProperty('value', text);
		}

		// Another property of the same document, without a granular permission, stays editable.
		await expect(field(page, 'intro', 'English')).not.toHaveAttribute('readonly', '');
	});
});
