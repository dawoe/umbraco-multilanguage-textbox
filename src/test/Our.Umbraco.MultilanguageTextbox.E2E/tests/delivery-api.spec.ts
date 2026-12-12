import { test, expect, type APIRequestContext } from '@playwright/test';

// The Delivery API output of the seeded "MLTB Test" document (scripts/seed.ts) per culture. The Delivery API is
// enabled with public access in the test site's appsettings.json, so no API key is needed. The culture is chosen
// with the Accept-Language header.

const ITEM_PATH = '/umbraco/delivery/api/v2/content/item/mltb-test';

const ROUTES: Record<string, string> = {
	'en-US': '/mltb-en/',
	'nl-NL': '/mltb-nl/',
	'fr-BE': '/mltb-fr/',
};

async function getProperties(request: APIRequestContext, culture: string): Promise<Record<string, unknown>> {
	const response = await request.get(ITEM_PATH, { headers: { 'Accept-Language': culture } });
	expect(response.status()).toBe(200);
	const content = await response.json();
	expect(content.name).toBe('MLTB Test');
	expect(content.route.path).toBe(ROUTES[culture]);
	return content.properties;
}

test('text_for_accept_language', async ({ request }) => {
	for (const [culture, title] of [
		['en-US', 'Hello'],
		['nl-NL', 'Hallo'],
		['fr-BE', 'Bonjour'],
	]) {
		const properties = await getProperties(request, culture);
		expect(properties.title, culture).toBe(title);
	}

	// The upgraded data type kind is output the same way.
	expect((await getProperties(request, 'en-US')).legacy).toBe('Legacy EN');
	expect((await getProperties(request, 'nl-NL')).legacy).toBe('Oud NL');
});

test('null_for_culture_without_text', async ({ request }) => {
	const french = await getProperties(request, 'fr-BE');
	// Stored text in other cultures only (intro: en-US; requiredLanguages and legacy: en-US and nl-NL).
	expect(french.intro).toBeNull();
	expect(french.requiredLanguages).toBeNull();
	expect(french.legacy).toBeNull();
	// No stored value at all.
	expect(french.empty).toBeNull();
	// The culture's own text is still there, so the nulls are not a missing culture.
	expect(french.title).toBe('Bonjour');

	const dutch = await getProperties(request, 'nl-NL');
	expect(dutch.intro).toBeNull();
	expect(dutch.mandatoryText).toBeNull();
	expect(dutch.requiredLanguages).toBe('Verplicht NL');
});
