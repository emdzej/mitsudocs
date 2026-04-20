import { test } from '@playwright/test';
import { join } from 'path';

const DIR = join(import.meta.dirname, '../../../docs/screenshots');
const shot = (name: string) => join(DIR, name);

const VIEWPORT = { width: 1440, height: 900 };

test.use({ viewport: VIEWPORT, colorScheme: 'dark' });

/** Seed localStorage with sample bookmarks, notes, and highlights so popups have content */
async function seedData(page: import('@playwright/test').Page) {
	await page.evaluate(() => {
		const now = new Date().toISOString();

		// Bookmarks
		const bookmarks = {
			collections: [
				{
					id: 'default',
					name: 'Bookmarks',
					items: [
						{ id: 'b1', type: 'electrical-wiring-page', title: 'Page 2A-4 — Engine Compartment', ref: '2A-4', createdAt: now },
						{ id: 'b2', type: 'electrical-wiring-connector', title: 'A-05 — Starter', ref: 'A-05', createdAt: now },
						{ id: 'b3', type: 'electrical-wiring-part', title: 'Air flow sensor', ref: 'Air flow sensor', createdAt: now },
						{ id: 'b4', type: 'electrical-wiring-page', title: 'Page 1A-6 — How to Read Circuit Diagrams', ref: '1A-6', createdAt: now },
					]
				},
				{
					id: 'engine',
					name: 'Engine',
					items: [
						{ id: 'b5', type: 'electrical-wiring-page', title: 'Page 2A-8 — 6G72 Engine', ref: '2A-8', createdAt: now },
						{ id: 'b6', type: 'electrical-wiring-connector', title: 'A-50 — Alternator', ref: 'A-50', createdAt: now },
					]
				}
			]
		};
		localStorage.setItem('mitsudocs-bookmarks', JSON.stringify(bookmarks));

		// Notes
		const notes = {
			notes: [
				{ id: 'n1', type: 'electrical-wiring-page', title: 'Page 2A-4', ref: '2A-4', text: '## Engine Compartment\n\nCheck connector **A-05** for corrosion.\n\n- Inspect pins\n- Clean contacts\n- Check ground wire', createdAt: now, updatedAt: now },
				{ id: 'n2', type: 'electrical-wiring-connector', title: 'A-05', ref: 'A-05', text: 'Starter motor connector. Pin 1: 12V, Pin 2: Ground', createdAt: now, updatedAt: now },
				{ id: 'n3', type: 'electrical-wiring-page', title: 'Page 1A-6', ref: '1A-6', text: 'Reference page for reading circuit diagrams', createdAt: now, updatedAt: now },
			]
		};
		localStorage.setItem('mitsudocs-notes', JSON.stringify(notes));

		// Highlights — some strokes on page 2A-4
		const highlights = {
			highlights: {
				'2A-4': [
					{
						id: 'h1', color: 'yellow',
						points: [[400,300],[420,310],[450,320],[500,340],[560,350],[630,355],[700,350],[760,340],[800,330],[850,320]]
					},
					{
						id: 'h2', color: 'blue',
						points: [[350,600],[380,610],[430,620],[500,640],[580,650],[660,660],[740,670],[820,680],[900,685],[950,680]]
					},
					{
						id: 'h3', color: 'green',
						points: [[500,900],[530,910],[570,920],[620,930],[680,935],[750,930],[820,920],[880,910],[930,900]]
					},
					{
						id: 'h4', color: 'pink',
						points: [[300,1200],[350,1210],[420,1220],[500,1230],[580,1235],[660,1230],[740,1220],[810,1210],[870,1200]]
					},
				]
			}
		};
		localStorage.setItem('mitsudocs-highlights', JSON.stringify(highlights));
	});
}

test('capture all screenshots', async ({ page }) => {
	const settle = (ms = 1500) => page.waitForTimeout(ms);

	// Seed data before navigating
	await page.goto('/electrical-wiring');
	await seedData(page);

	// --- Document Browser ---

	// 01: Default 2-page view
	await page.goto('/electrical-wiring?page=9');
	await settle();
	await page.screenshot({ path: shot('01-document-browser.png') });

	// 02: 2-page layout deeper in manual
	await page.goto('/electrical-wiring?page=50');
	await settle();
	await page.screenshot({ path: shot('02-document-browser-2page.png') });

	// 03: Fit-page mode
	const fitPageBtn = page.locator('button').filter({ hasText: 'Fit Page' });
	if (await fitPageBtn.count()) {
		await fitPageBtn.click();
		await settle();
	}
	await page.screenshot({ path: shot('03-document-browser-fit-page.png') });

	// --- Connectors ---

	// 04: Connector list
	await page.goto('/electrical-wiring/connectors');
	await settle();
	await page.screenshot({ path: shot('04-connectors-list.png') });

	// 05: Connector search
	await page.goto('/electrical-wiring/connectors?q=starter');
	await settle();
	await page.screenshot({ path: shot('05-connectors-search.png') });

	// 06: Connector detail with page preview
	await page.goto('/electrical-wiring/connectors?q=starter');
	await settle(2000);
	// Click the first connector in the scrollable list
	const connListBtn = page.locator('.overflow-y-auto button').first();
	await connListBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
	if (await connListBtn.count()) {
		await connListBtn.click();
		await settle();
		// Now click a page reference button to open page preview
		const pageRefBtn = page.locator('button').filter({ hasText: /^\dA-\d/ }).first();
		if (await pageRefBtn.count()) {
			await pageRefBtn.click();
			await settle(2000);
		}
		await page.screenshot({ path: shot('06-connector-detail.png') });
	}

	// --- Parts ---

	// 07: Parts list
	await page.goto('/electrical-wiring/parts');
	await settle();
	await page.screenshot({ path: shot('07-parts-list.png') });

	// 08: Parts search
	await page.goto('/electrical-wiring/parts?q=sensor');
	await settle();
	await page.screenshot({ path: shot('08-parts-search.png') });

	// 09: Part detail
	await page.goto('/electrical-wiring/parts?q=sensor');
	await settle(2000);
	const partBtn = page.locator('.overflow-y-auto button').first();
	await partBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
	if (await partBtn.count()) {
		await partBtn.click();
		await settle();
		await page.screenshot({ path: shot('09-part-detail.png') });
	}

	// --- Fuses & Relays ---

	// 10: Fusible Links tab (default)
	await page.goto('/electrical-wiring/fuses');
	await settle();
	await page.screenshot({ path: shot('10-fuses-relays.png') });

	// 11: Dedicated Fuses tab
	const tab2 = page.locator('button').filter({ hasText: 'Dedicated Fuses' });
	if (await tab2.count()) {
		await tab2.click();
		await settle();
		await page.screenshot({ path: shot('11-fuses-relays-tab2.png') });
	}

	// --- Bookmarks ---

	// 12: Bookmark dialog on a page
	await page.goto('/electrical-wiring?page=20');
	await settle();
	const bookmarkPageBtn = page.locator('button[title*="ookmark"]').first();
	if (await bookmarkPageBtn.count()) {
		await bookmarkPageBtn.click();
		await settle(500);
		await page.screenshot({ path: shot('12-bookmark-dialog.png') });
		await page.keyboard.press('Escape');
		await settle(300);
	}

	// 13: Bookmarks popup (header)
	const headerBookmarkBtn = page.locator('header button[title="Bookmarks"]');
	if (await headerBookmarkBtn.count()) {
		await headerBookmarkBtn.click();
		await settle(500);
		await page.screenshot({ path: shot('13-bookmarks-popup.png') });
		// Close via the × button inside the popup
		const closeBtn = page.locator('button').filter({ hasText: '×' }).first();
		if (await closeBtn.count()) await closeBtn.click();
		await settle(300);
	}

	// --- Notes ---

	// 14: Notes dialog on a page
	await page.goto('/electrical-wiring?page=20');
	await settle();
	const notePageBtn = page.locator('button[title="Notes"]').first();
	// Use the per-page note button (not header one)
	const pageNoteBtn = page.locator('.relative button[title="Notes"], button[title="Add note"]').first();
	if (await pageNoteBtn.count()) {
		await pageNoteBtn.click();
		await settle(500);
		await page.screenshot({ path: shot('14-notes-dialog.png') });
	}

	// 15: Notes with text being edited
	const noteTextarea = page.locator('textarea');
	if (await noteTextarea.count()) {
		await noteTextarea.fill('## Engine Compartment\n\nCheck wiring harness connector **C-15** for corrosion.\n\n- Inspect pins\n- Clean contacts');
		await settle(300);
		await page.screenshot({ path: shot('15-notes-editing.png') });
		await page.keyboard.press('Escape');
		await settle(300);
	}

	// 16: Notes popup (header)
	await page.goto('/electrical-wiring?page=20');
	await settle();
	const headerNotesBtn = page.locator('header button[title="Notes"]');
	if (await headerNotesBtn.count()) {
		await headerNotesBtn.click();
		await settle(500);
		await page.screenshot({ path: shot('16-notes-popup.png') });
		// Close via × button
		const notesCloseBtn = page.locator('button').filter({ hasText: '×' }).first();
		if (await notesCloseBtn.count()) await notesCloseBtn.click();
		await settle(300);
	}

	// --- Highlights ---

	// 17: Page with highlights visible (seeded data on page 2A-4)
	await page.goto('/electrical-wiring?page=19');
	await settle(2000);
	await page.screenshot({ path: shot('17-highlights-visible.png') });

	// 18: Draw mode active with color swatches
	const drawBtn = page.locator('button[title*="raw"], button[title*="ighlight"]').first();
	if (await drawBtn.count()) {
		await drawBtn.click();
		await settle(500);
		await page.screenshot({ path: shot('18-highlights-draw-mode.png') });
	}
});
