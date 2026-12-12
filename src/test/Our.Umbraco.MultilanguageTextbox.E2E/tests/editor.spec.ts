import { expect, type Locator, type Page } from '@playwright/test';
import { test, type ApiHelpers } from '@umbraco-cms/acceptance-test-helpers';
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

async function openDocument(page: Page, id: string): Promise<void> {
	await page.goto(`/umbraco/section/content/workspace/document/edit/${id}`);
	await expect(property(page, 'title').locator(EDITOR).locator('uui-input')).toHaveCount(LANGUAGES.length, {
		timeout: 30_000,
	});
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

/** Clicks Save and waits for the document update to succeed. */
async function save(page: Page, id: string): Promise<void> {
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === 'PUT' &&
			response.url().endsWith(`/umbraco/management/api/v1/document/${id}`) &&
			response.status() === 200,
	);
	await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.Save').click();
	await saved;
}

/** The stored value of a property, read through the Management API, sorted by culture. */
async function stored(umbracoApi: ApiHelpers, id: string, alias: string): Promise<Text[]> {
	const document = await umbracoApi.document.get(id);
	const value: Text[] = document.values.find((v: { alias: string }) => v.alias === alias)?.value ?? [];
	return [...value].sort((a, b) => a.culture.localeCompare(b.culture));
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
