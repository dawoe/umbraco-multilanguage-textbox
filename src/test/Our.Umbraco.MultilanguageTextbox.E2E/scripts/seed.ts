// Seeds the scenario the E2E tests rely on into a running Website-V19 site: the languages en-US (default,
// mandatory), nl-NL (mandatory) and fr-BE, the four Multilanguage Textbox data types (three of the new kind,
// one of the upgraded kind), the mltbTestPage template and document type, the mltbImage media type and the
// "MLTB Image" media item, and the published "MLTB Test" document with the domains /mltb-en, /mltb-nl and
// /mltb-fr. Run once against a fresh database, after `npx playwright test --project setup` has stored the
// backoffice login in .auth/user.json:
//
//   npm run seed
import 'dotenv/config';
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'fs';
import { randomUUID } from 'crypto';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const storageState = join(__dirname, '../.auth/user.json');
const viewPath = join(__dirname, '../../../../test-sites/Website-V19/Views/mltbTestPage.cshtml');
const umbracoUrl = process.env.UMBRACO_URL ?? 'https://localhost:44350';

// The Umbraco testhelpers read the URL when they are loaded, so set it before importing them.
process.env.URL = umbracoUrl;
process.env.STORAGE_STATE_PATH = storageState;
const { ApiHelpers } = await import('@umbraco-cms/acceptance-test-helpers');

// New kind: the schema is Umbraco.Plain.Json and the property editor UI is the package's.
// Upgraded kind (a data type migrated from an older version): the package's alias for both.
const packageAlias = 'Our.Umbraco.MultilanguageTextbox';
const plainJsonAlias = 'Umbraco.Plain.Json';
const documentName = 'MLTB Test';
const mediaName = 'MLTB Image';
const domains = [
	{ domainName: '/mltb-en', isoCode: 'en-US' },
	{ domainName: '/mltb-nl', isoCode: 'nl-NL' },
	{ domainName: '/mltb-fr', isoCode: 'fr-BE' },
];

// The stored value: one { culture, text } entry per language that has text.
const texts = (values: Record<string, string>) =>
	Object.entries(values).map(([culture, text]) => ({ culture, text }));

if (!existsSync(storageState)) {
	throw new Error(`No login state at ${storageState}. Run "npx playwright test --project setup" first.`);
}

const browser = await chromium.launch();
try {
	const context = await browser.newContext({ storageState, ignoreHTTPSErrors: true });
	const page = await context.newPage();
	const api = new ApiHelpers(page);
	await api.isLoginStateValid();
	const managementApi = `${api.baseUrl}/umbraco/management/api/v1`;

	const ensureOk = async (what: string, response: { ok(): boolean; status(): number; text(): Promise<string> }) => {
		if (!response.ok()) {
			throw new Error(`${what} answered ${response.status()}: ${await response.text()}`);
		}
	};

	// The seed is not idempotent: a run that failed halfway leaves part of the scenario behind.
	// On a failed run, stop the site, delete the database (umbraco/Data/Umbraco.sqlite.db*) and start over.
	if (await api.document.doesNameExist(documentName)) {
		throw new Error(`"${documentName}" already exists: seed only runs against a fresh database.`);
	}

	// Publish the starter kit content first, so "MLTB Test" is never the first published root node
	// (Umbraco serves that one at "/").
	const home = await api.document.getByName('Home');
	if (!home) {
		throw new Error('No "Home" document: the starter kit content is missing.');
	}
	const publishHome = await api.put(`${managementApi}/document/${home.id}/publish-with-descendants`, {
		includeUnpublishedDescendants: true,
		cultures: [],
	});
	await ensureOk('Publishing the starter kit content', publishHome);
	const { taskId } = await publishHome.json();
	for (let attempt = 0; ; attempt++) {
		const result = await api.get(`${managementApi}/document/${home.id}/publish-with-descendants/result/${taskId}`);
		if (result.ok() && (await result.json()).isComplete) {
			break;
		}
		if (attempt >= 60) {
			throw new Error(`Publishing the starter kit content did not finish (last answer ${result.status()}).`);
		}
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}

	// Languages: en-US (the install's default) becomes mandatory; nl-NL is mandatory, fr-BE is not.
	const english = await api.language.get('en-US');
	await ensureOk(
		'Making en-US mandatory',
		await api.language.update('en-US', { ...english, isDefault: true, isMandatory: true }),
	);
	for (const language of [
		{ name: 'Dutch (Netherlands)', isoCode: 'nl-NL', isMandatory: true },
		{ name: 'French (Belgium)', isoCode: 'fr-BE', isMandatory: false },
	]) {
		await ensureOk(
			`Creating ${language.isoCode}`,
			await api.post(`${managementApi}/language`, { ...language, isDefault: false, fallbackIsoCode: null }),
		);
	}

	// The helper types every configuration value as a string; these are booleans.
	const config = (values: Record<string, boolean>) =>
		Object.entries(values).map(([alias, value]) => ({ alias, value: value as unknown as string }));
	const textboxId = await api.dataType.create('Multilanguage Textbox', plainJsonAlias, packageAlias, []);
	const textAreaId = await api.dataType.create(
		'Multilanguage Textbox (text area)',
		plainJsonAlias,
		packageAlias,
		config({ useTextArea: true }),
	);
	const mandatoryLanguagesId = await api.dataType.create(
		'Multilanguage Textbox (mandatory languages)',
		plainJsonAlias,
		packageAlias,
		config({ isMandatoryLanguageRequired: true }),
	);
	const upgradedId = await api.dataType.create('Multilanguage Textbox (upgraded)', packageAlias, packageAlias, []);
	for (const [name, id] of [
		['Multilanguage Textbox', textboxId],
		['Multilanguage Textbox (text area)', textAreaId],
		['Multilanguage Textbox (mandatory languages)', mandatoryLanguagesId],
		['Multilanguage Textbox (upgraded)', upgradedId],
	]) {
		if (!id) {
			throw new Error(`Creating the data type "${name}" failed.`);
		}
	}

	// The scenario needs a picker of one media item, so the view reads an IPublishedContent. In Umbraco 19 that is
	// the "Single Media Picker" (Umbraco.MediaPicker.Single); "Media Picker" (Umbraco.MediaPicker3) always picks
	// several. The default data types sit in folders named after their editor, and api.dataType.getByName can find
	// a folder instead of the data type, so look it up by its editor.
	const singleMediaPickerAlias = 'Umbraco.MediaPicker.Single';
	const mediaPickers = await api.get(`${managementApi}/filter/data-type?take=100&editorAlias=${singleMediaPickerAlias}`);
	await ensureOk('Finding the "Single Media Picker" data type', mediaPickers);
	const mediaPickerItem = (await mediaPickers.json()).items.find(
		(item: { name: string }) => item.name === 'Single Media Picker',
	);
	const mediaPicker = mediaPickerItem ? await api.dataType.get(mediaPickerItem.id) : undefined;
	if (!mediaPicker || mediaPicker.editorAlias !== singleMediaPickerAlias) {
		throw new Error(`No "Single Media Picker" data type (${singleMediaPickerAlias}) found.`);
	}

	const templateId = await api.template.create('MLTB Test Page', 'mltbTestPage', readFileSync(viewPath, 'utf8'));

	const property = (
		groupId: string,
		sortOrder: number,
		alias: string,
		name: string,
		dataTypeId: string,
		mandatory = false,
	) => ({
		id: randomUUID(),
		container: { id: groupId },
		sortOrder,
		alias,
		name,
		description: '',
		dataType: { id: dataTypeId },
		variesByCulture: false,
		variesBySegment: false,
		validation: { mandatory, mandatoryMessage: null, regEx: null, regExMessage: null },
		appearance: { labelOnTop: false },
	});

	const mediaGroupId = randomUUID();
	const mediaTypeId = await api.mediaType.create({
		alias: 'mltbImage',
		name: 'MLTB Image',
		description: '',
		icon: 'icon-picture',
		allowedAsRoot: true,
		variesByCulture: false,
		variesBySegment: false,
		collection: null,
		isElement: false,
		properties: [property(mediaGroupId, 0, 'altText', 'Alt text', textboxId)],
		containers: [{ id: mediaGroupId, parent: null, name: 'Content', type: 'Group', sortOrder: 0 }],
		allowedMediaTypes: [],
		compositions: [],
		id: randomUUID(),
		folder: null,
	});
	if (!mediaTypeId) {
		throw new Error('Creating the media type "mltbImage" failed.');
	}

	const mediaId = await api.media.create({
		id: randomUUID(),
		parent: null,
		mediaType: { id: mediaTypeId },
		variants: [{ culture: null, segment: null, name: mediaName }],
		values: [{ alias: 'altText', value: texts({ 'nl-NL': 'Alt NL' }), culture: null, segment: null }],
	});
	if (!mediaId) {
		throw new Error(`Creating the media item "${mediaName}" failed.`);
	}

	const groupId = randomUUID();
	const documentTypeId = await api.documentType.create({
		alias: 'mltbTestPage',
		name: 'MLTB Test Page',
		description: '',
		icon: 'icon-globe',
		allowedAsRoot: true,
		allowedInLibrary: false,
		variesByCulture: false,
		variesBySegment: false,
		collection: null,
		isElement: false,
		properties: [
			property(groupId, 0, 'title', 'Title', textboxId),
			property(groupId, 1, 'intro', 'Intro', textAreaId),
			property(groupId, 2, 'requiredLanguages', 'Required languages', mandatoryLanguagesId),
			property(groupId, 3, 'legacy', 'Legacy', upgradedId),
			property(groupId, 4, 'empty', 'Empty', textboxId),
			property(groupId, 5, 'mandatoryText', 'Mandatory text', textboxId, true),
			property(groupId, 6, 'image', 'Image', mediaPicker.id),
		],
		containers: [{ id: groupId, parent: null, name: 'Content', type: 'Group', sortOrder: 0 }],
		allowedDocumentTypes: [],
		compositions: [],
		id: randomUUID(),
		folder: null,
		allowedTemplates: [{ id: templateId }],
		defaultTemplate: { id: templateId },
		cleanup: { preventCleanup: false, keepAllVersionsNewerThanDays: null, keepLatestVersionPerDayForDays: null },
	});

	const value = (alias: string, content: unknown) => ({ alias, value: content, culture: null, segment: null });
	const documentId = await api.document.create({
		id: randomUUID(),
		parent: null,
		documentType: { id: documentTypeId },
		template: { id: templateId },
		variants: [{ culture: null, segment: null, name: documentName }],
		values: [
			value('title', texts({ 'en-US': 'Hello', 'nl-NL': 'Hallo', 'fr-BE': 'Bonjour' })),
			value('intro', texts({ 'en-US': 'English intro' })),
			value('requiredLanguages', texts({ 'en-US': 'Required EN', 'nl-NL': 'Verplicht NL' })),
			value('legacy', texts({ 'en-US': 'Legacy EN', 'nl-NL': 'Oud NL' })),
			value('mandatoryText', texts({ 'en-US': 'Mandatory EN' })),
			value('image', [
				{ key: randomUUID(), mediaKey: mediaId, mediaTypeAlias: 'mltbImage', crops: [], focalPoint: null },
			]),
		],
	});
	if (!documentId) {
		throw new Error(`Creating "${documentName}" failed.`);
	}

	await ensureOk(
		`Setting the domains of "${documentName}"`,
		await api.document.updateDomains(documentId, { defaultIsoCode: null, domains }),
	);

	const publishStatus = await api.document.publish(documentId);
	if (publishStatus !== 200) {
		throw new Error(`Publishing "${documentName}" answered ${publishStatus}.`);
	}

	// The tests and the template expect these URLs; anything else means the content tree is not as expected.
	const urlsResponse = await api.get(`${managementApi}/document/urls?id=${documentId}`);
	await ensureOk(`Reading the URLs of "${documentName}"`, urlsResponse);
	const urlInfos: { culture: string | null; url: string | null }[] = (await urlsResponse.json())[0]?.urlInfos ?? [];
	for (const { domainName, isoCode } of domains) {
		if (!urlInfos.some((info) => info.culture === isoCode && info.url === `${domainName}/`)) {
			throw new Error(
				`"${documentName}" has no URL ${domainName}/ for ${isoCode}; it has ${JSON.stringify(urlInfos)}.`,
			);
		}
	}

	console.log(`Seeded "${documentName}" (${documentId}) at ${domains.map((domain) => `${domain.domainName}/`).join(', ')}`);
} finally {
	await browser.close();
}
