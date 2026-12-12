import { test, expect, type Page } from '@playwright/test';

// The published "MLTB Test" page (scripts/seed.ts) rendered by Views/mltbTestPage.cshtml under its three
// domains: /mltb-en/ (en-US), /mltb-nl/ (nl-NL) and /mltb-fr/ (fr-BE). Every property is a
// <span id="<alias>" data-has-value="true|false">text</span>; #altText comes from the picked media item.

type Culture = 'en' | 'nl' | 'fr';

async function openPage(page: Page, culture: Culture): Promise<void> {
	const response = await page.goto(`/mltb-${culture}/`);
	expect(response?.status()).toBe(200);
	await expect(page.locator('h1')).toHaveText('MLTB Test');
}

/** Asserts the rendered text and HasValue of one property on the open page. */
async function expectProperty(page: Page, alias: string, text: string): Promise<void> {
	const span = page.locator(`#${alias}`);
	await expect(span).toHaveText(text);
	await expect(span).toHaveAttribute('data-has-value', text === '' ? 'false' : 'true');
}

test('title_per_culture', async ({ page }) => {
	for (const [culture, text] of [
		['en', 'Hello'],
		['nl', 'Hallo'],
		['fr', 'Bonjour'],
	] as const) {
		await openPage(page, culture);
		await expectProperty(page, 'title', text);
	}
});

test('empty_culture_has_no_value', async ({ page }) => {
	// intro has only en-US text and legacy only en-US and nl-NL: neither has a value in fr-BE.
	await openPage(page, 'fr');
	await expectProperty(page, 'intro', '');
	await expectProperty(page, 'legacy', '');
	// A property without any stored value has no value either, and the page still renders the other properties.
	await expectProperty(page, 'empty', '');
	await expectProperty(page, 'title', 'Bonjour');

	// The same properties do have a value in the cultures that have text.
	await openPage(page, 'en');
	await expectProperty(page, 'intro', 'English intro');
	await expectProperty(page, 'legacy', 'Legacy EN');
});

test('upgraded_kind_renders', async ({ page }) => {
	// legacy uses the upgraded data type (editor alias and UI alias both Our.Umbraco.MultilanguageTextbox).
	for (const [culture, text] of [
		['en', 'Legacy EN'],
		['nl', 'Oud NL'],
		['fr', ''],
	] as const) {
		await openPage(page, culture);
		await expectProperty(page, 'legacy', text);
	}
});

test('media_alt_text_per_culture', async ({ page }) => {
	// The "MLTB Image" media item has alt text in nl-NL only.
	for (const [culture, text] of [
		['en', ''],
		['nl', 'Alt NL'],
		['fr', ''],
	] as const) {
		await openPage(page, culture);
		await expectProperty(page, 'altText', text);
	}
});
