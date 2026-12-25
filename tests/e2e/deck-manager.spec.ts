// openspec/specs/deck-manager + deck-legality (checklist)
import { test, expect, type Page } from './fixtures';
import { CHAMPION, CHAMPION_NAME, emptyDeck, LEGEND, LEGEND_NAME, legalDeck, seedDecks, slugOf, storedDecks } from './decks';

const browser = (page: Page) => page.getByRole('region', { name: 'Card browser' });
const deckPane = (page: Page) => page.getByRole('complementary', { name: 'Deck' });
const ledger = (page: Page, name: string) => page.getByRole('group', { name: 'Deck sections' }).getByRole('button', { name: new RegExp(`^${name}`) });
const browserTile = (page: Page, name: string) => browser(page).getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
const verdict = (page: Page) => page.locator('#deck-verdict');
const live = (page: Page) => page.getByRole('status');

async function search(page: Page, text: string): Promise<void> {
	await browser(page).getByRole('searchbox').fill(text);
}

async function openDeck(page: Page, id: string): Promise<void> {
	await page.goto(`/decks/build#d/${id}`);
	await expect(deckPane(page)).toBeVisible();
}

test.describe('opening', () => {
	test('without a deck in the address it points back to the library', async ({ page }) => {
		await seedDecks(page, []);
		await page.goto('/decks/build');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deck manager');
		await expect(page.getByRole('link', { name: 'Go to your decks' })).toBeVisible();
	});

	test('a missing deck says so', async ({ page }) => {
		await seedDecks(page, []);
		await page.goto('/decks/build#d/nope');
		await expect(page.getByText('This deck could not be loaded')).toBeVisible();
	});

	test('an owned deck shows its editable name, legend and seeded runes', async ({ page }) => {
		await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
		await openDeck(page, 'x');
		await expect(page.getByRole('textbox', { name: 'Deck name' })).toHaveValue('Fresh Fox');
		await expect(deckPane(page).getByRole('link', { name: LEGEND_NAME })).toBeVisible();
		await expect(ledger(page, 'Runes')).toContainText('12');
		await expect(deckPane(page).getByRole('slider', { name: 'Rune split: Calm to Mind' })).toHaveValue('6');
	});
});

test.describe('editing', () => {
	test.beforeEach(async ({ page }) => {
		await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
		await openDeck(page, 'x');
	});

	test('clicking a card adds one copy to its natural section', async ({ page }) => {
		await search(page, CHAMPION_NAME);
		await browserTile(page, CHAMPION_NAME).getByRole('link').click();
		await expect(ledger(page, 'Main')).toContainText('1');
		expect((await storedDecks(page))[0].main).toEqual([{ card: CHAMPION, qty: 1 }]);
	});

	test('the copy limit refuses the fourth copy with a visible reason', async ({ page }) => {
		await search(page, CHAMPION_NAME);
		const add = browserTile(page, CHAMPION_NAME).getByRole('button', { name: 'Add copy to Main Deck' });
		for (let i = 0; i < 4; i++) await add.click();
		await expect(live(page)).toContainText('copy limit 3');
		expect((await storedDecks(page))[0].main).toEqual([{ card: CHAMPION, qty: 3 }]);
		await expect(deckPane(page).getByText('copy limit 3')).toBeVisible();
	});

	test('the deck-side steppers remove copies', async ({ page }) => {
		await search(page, CHAMPION_NAME);
		await browserTile(page, CHAMPION_NAME).getByRole('button', { name: 'Add copy to Main Deck' }).click();
		await deckPane(page).getByRole('button', { name: `Remove copy of ${CHAMPION_NAME}` }).click();
		expect((await storedDecks(page))[0].main).toEqual([]);
	});

	// a section in view above the drag overlay still takes a card itself
	test('dragging a card onto its section adds it there', async ({ page }) => {
		await ledger(page, 'Battlefields').click();
		const tile = browser(page).locator('#bd-list li[data-slug]').first();
		const slug = await tile.getAttribute('data-slug');
		await tile.dragTo(page.locator('[data-section="battlefields"]'));
		await expect.poll(async () => (await storedDecks(page))[0].battlefields).toEqual([{ card: slug, qty: 1 }]);
	});

	test('clicking another legend replaces the placed one', async ({ page }) => {
		await ledger(page, 'Legend').click();
		const other = slugOf('Blind Monk');
		await search(page, 'Blind Monk');
		await browser(page).locator(`li[data-slug="${other}"] a`).click();
		await expect.poll(async () => (await storedDecks(page))[0].legend).toEqual([{ card: other, qty: 1 }]);
	});

	test('the domain filter comes preset to the Legend colors', async ({ page }) => {
		await browser(page).getByRole('button', { name: /Filters/ }).click();
		const filters = page.getByRole('group', { name: 'Card filters' });
		await expect(filters).toBeVisible();
		await expect(filters.getByRole('button', { name: 'Calm', exact: true })).toHaveAttribute('aria-pressed', 'true');
		await expect(filters.getByRole('button', { name: 'Mind', exact: true })).toHaveAttribute('aria-pressed', 'true');
		await expect(filters.getByRole('button', { name: 'Fury', exact: true })).toHaveAttribute('aria-pressed', 'false');
	});

	test('the rune slider is the only rune control and rebalances the rune deck', async ({ page }) => {
		await expect(page.getByRole('spinbutton')).toHaveCount(0);
		const slider = deckPane(page).getByRole('slider', { name: /Rune split/ });
		await slider.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(async () => (await storedDecks(page))[0].rune.find((s) => s.card === slugOf('Calm Rune'))?.qty).toBe(7);
		expect((await storedDecks(page))[0].rune.find((s) => s.card === slugOf('Mind Rune'))?.qty).toBe(5);
	});

	test('General info is open with the slider ends, rune cards and battlefields under it, and rolls up to a preview', async ({ page }) => {
		const toggle = deckPane(page).getByRole('button', { name: /^General info/ });
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		const [l, c] = [await page.locator('[data-section="legend"] [data-rows="legend"] > li').boundingBox(), await page.locator('[data-champion-zone] [data-champion-pick]').boundingBox()];
		expect(l && c && Math.abs(l.width - c.width) < 1 && Math.abs(l.height - c.height) < 1).toBe(true);
		await expect(deckPane(page).locator('[data-slider-end]')).toHaveCount(2);
		await expect(deckPane(page).locator('[data-slider-end] img[alt="Calm"]')).toBeVisible();
		await expect(deckPane(page).locator('[data-section="legend"] [data-rows="rune"] > li')).toHaveCount(2);
		const slider = await deckPane(page).getByRole('slider', { name: /Rune split/ }).boundingBox();
		const fields = await deckPane(page).locator('[data-section="battlefields"]').boundingBox();
		expect(slider && fields && fields.y > slider.y).toBe(true);
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('[data-summary-card="legend"]')).toBeVisible();
		await expect(page.locator('[data-battlefield-count]')).toContainText('0 / 3');
		const rolled = deckPane(page).getByRole('slider', { name: /Rune split/ });
		await rolled.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(async () => (await storedDecks(page))[0].rune.find((s) => s.card === slugOf('Calm Rune'))?.qty).toBe(7);
		await ledger(page, 'Runes').click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(deckPane(page).getByRole('slider', { name: /Rune split/ })).toHaveValue('7');
	});

	test('replacing the Legend turns the edited runes to its colors (the kept color keeps its count) and drops the others', async ({ page }) => {
		const slider = deckPane(page).getByRole('slider', { name: /Rune split/ });
		await slider.focus();
		await page.keyboard.press('ArrowRight'); // Calm 7 / Mind 5
		await expect.poll(async () => (await storedDecks(page))[0].rune.find((s) => s.card === slugOf('Calm Rune'))?.qty).toBe(7);
		const other = slugOf('Blind Monk'); // a Calm + Body Legend
		await ledger(page, 'Legend').click();
		await search(page, 'Blind Monk');
		await browser(page).locator(`li[data-slug="${other}"] a`).click();
		await expect.poll(async () => Object.fromEntries((await storedDecks(page))[0].rune.map((s) => [s.card, s.qty]))).toEqual({ [slugOf('Calm Rune')]: 7, [slugOf('Body Rune')]: 5 });
		await expect(deckPane(page).locator(`[data-rows="rune"] > li[data-slug="${slugOf('Body Rune')}"]`)).toBeVisible();
		await expect(deckPane(page).locator(`[data-rows="rune"] > li[data-slug="${slugOf('Mind Rune')}"]`)).toHaveCount(0);
		await expect(deckPane(page).locator('[data-slider-end] img[alt="Body"]')).toBeVisible();
	});

	test('the champion zone places a tag-matching champion', async ({ page }) => {
		await page.getByRole('button', { name: 'Select champion' }).click();
		await expect(page.getByRole('button', { name: 'Picking — click a champion' })).toBeVisible();
		await search(page, CHAMPION_NAME);
		await browserTile(page, CHAMPION_NAME).getByRole('link').click();
		await expect(page.locator(`[data-champion-face] > [data-slug="${CHAMPION}"]`)).toBeVisible();
		const stored = (await storedDecks(page))[0];
		expect(stored.champion).toBe(CHAMPION);
		expect(stored.main).toEqual([]); // a card of its own, not one of the 39
	});

	test('the title is edited in place and saved', async ({ page }) => {
		const name = page.getByRole('textbox', { name: 'Deck name' });
		await name.fill('Renamed Fox');
		await name.press('Enter');
		await expect(page.getByRole('status').filter({ hasText: 'Deck renamed to Renamed Fox' })).toBeAttached();
		await page.reload();
		await expect(page.getByRole('textbox', { name: 'Deck name' })).toHaveValue('Renamed Fox');
	});

	test('Escape cancels a title edit', async ({ page }) => {
		const name = page.getByRole('textbox', { name: 'Deck name' });
		await name.fill('Never Saved');
		await name.press('Escape');
		await expect(name).toHaveValue('Fresh Fox');
	});
});

test.describe('legality checklist', () => {
	test('a complete legal deck reads Legal with every rule passing', async ({ page }) => {
		await seedDecks(page, [legalDeck('l')]);
		await openDeck(page, 'l');
		await expect(verdict(page)).toHaveText('Legal');
		const items = page.locator('#deck-checklist > li');
		await expect(items).toHaveCount(11);
		await expect(page.locator('#deck-checklist > li[data-status="pass"]')).toHaveCount(11);
	});

	test('a deck with only a Legend reads Not legal and names the failing rules', async ({ page }) => {
		await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
		await openDeck(page, 'x');
		await expect(verdict(page)).toHaveText('Not legal');
		await verdict(page).click(); // the checklist is a popover opened from the verdict pill
		const checklist = page.getByRole('region', { name: 'Deck legality' });
		await expect(checklist.getByText('Main deck: exactly 39')).toBeVisible();
		await expect(page.locator('#deck-checklist > li[data-status="fail"]').filter({ hasText: 'Main deck: exactly 39' })).toHaveCount(1);
		await expect(page.locator('#deck-checklist > li[data-status="fail"]').filter({ hasText: 'Battlefields' })).toHaveCount(1);
	});

	test('without a Legend, color and champion checks are pending', async ({ page }) => {
		await seedDecks(page, [emptyDeck('n', 'No Legend')]);
		await openDeck(page, 'n');
		await expect(page.locator('#deck-checklist > li[data-status="pending"]').filter({ hasText: 'Domain identity' })).toHaveCount(1);
		await expect(page.locator('#deck-checklist > li[data-status="pending"]').filter({ hasText: 'Champion unit' })).toHaveCount(1);
	});

	test('a banned card fails the bans rule', async ({ page }) => {
		const deck = legalDeck('b');
		deck.side = [{ card: slugOf('Called Shot'), qty: 1 }];
		await seedDecks(page, [deck]);
		await openDeck(page, 'b');
		await expect(page.locator('#deck-checklist > li[data-status="fail"]').filter({ hasText: 'Constructed bans' })).toHaveCount(1);
	});
});

test.describe('sharing', () => {
	test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

	test('the copied decklist imports as the same deck', async ({ page }) => {
		await seedDecks(page, [legalDeck('l', 'Listed Fox')]);
		await openDeck(page, 'l');
		await page.getByRole('button', { name: 'Copy decklist' }).click();
		await expect(page.getByRole('button', { name: 'List copied ✓' })).toBeVisible();
		const text = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '');
		expect(text).toMatch(/^Legend:\n1 Ahri, Nine-Tailed Fox\n\nChampion:\n1 /);
		await page.goto('/decks');
		await page.locator('#open-import-modal').click();
		await page.locator('#import-text').fill(text);
		await page.locator('#import-accept').click();
		await expect(page).toHaveURL(/build#d/);
		await expect(verdict(page)).toHaveText('Legal');
		const decks = await storedDecks(page);
		const before = decks.find((d) => d.id === 'l')!;
		const after = decks.find((d) => d.id !== 'l')!;
		expect([after.champion, after.main, after.rune, after.side]).toEqual([before.champion, before.main, before.rune, before.side]);
	});

	test('a copied link opens the same deck read-only, and can be saved', async ({ page }) => {
		await seedDecks(page, [legalDeck('l', 'Shared Fox')]);
		await openDeck(page, 'l');
		await page.getByRole('button', { name: 'Copy deck link' }).click();
		await expect(page.getByRole('button', { name: 'Link copied ✓' })).toBeVisible();
		const url = await page.evaluate(() => navigator.clipboard.readText());
		expect(url).toMatch(/\/decks\/build#s\/.+/);

		await page.goto('about:blank');
		await page.goto(url);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shared Fox');
		await expect(page.getByRole('textbox', { name: 'Deck name' })).toBeHidden();
		await expect(page.getByRole('button', { name: 'Copy deck link' })).toBeHidden();
		await expect(verdict(page)).toHaveText('Legal');
		await page.getByRole('button', { name: 'Save as my deck' }).click();
		await expect(page).toHaveURL(/#d\//);
		await expect(page.getByRole('textbox', { name: 'Deck name' })).toHaveValue('Shared Fox');
		expect(await storedDecks(page)).toHaveLength(2);
	});

	test('a broken share link explains itself', async ({ page }) => {
		await page.goto('/decks/build#s/!!!garbage');
		await expect(page.getByText('This deck link is not a valid deck payload.')).toBeVisible();
	});
});

test('the page never scrolls; only its panes do', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	await page.mouse.move(300, 600);
	await page.mouse.wheel(0, 3000);
	await page.waitForTimeout(300);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	expect(await browser(page).evaluate((el: Element) => el.scrollTop)).toBeGreaterThan(0);
	const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
	expect(overflow).toBeLessThanOrEqual(0);
});

test('either column can be hidden so the other takes the whole width', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	const panels = page.getByRole('group', { name: 'Visible panels' });
	const show = (name: string) => panels.getByRole('button', { name, exact: true }).click();
	const width = async (pane: ReturnType<Page['locator']>) => (await pane.boundingBox())!.width;
	await expect(panels.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true');

	await browser(page).evaluate((el: Element) => el.scrollTo(0, 400));
	await show('Deck only');
	await expect(browser(page)).toBeHidden();
	expect(await width(deckPane(page))).toBeGreaterThan(1300);

	await show('Both');
	await expect(browser(page)).toBeVisible();
	expect(await width(deckPane(page))).toBeLessThan(750);
	expect(await browser(page).evaluate((el: Element) => el.scrollTop)).toBe(400);

	await show('Cards only');
	await expect(deckPane(page)).toBeHidden();
	expect(await width(browser(page))).toBeGreaterThan(1300);
	await search(page, CHAMPION_NAME);
	await browserTile(page, CHAMPION_NAME).getByRole('link').click();
	await expect.poll(async () => (await storedDecks(page))[0].main).toEqual([{ card: CHAMPION, qty: 1 }]);

	// a champion is picked from the cards, so they come back
	await show('Deck only');
	await page.getByRole('button', { name: 'Select champion' }).click();
	await expect(browser(page)).toBeVisible();
	await expect(deckPane(page)).toBeVisible();
});

test('a phone keeps swapping panes and has no panel switch', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	await page.getByRole('group', { name: 'Visible panels' }).getByRole('button', { name: 'Cards only' }).click();
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(page.getByRole('group', { name: 'Visible panels' })).toBeHidden();
	await browser(page).getByRole('button', { name: /^Deck/ }).click();
	await expect(deckPane(page)).toBeVisible();
	await expect(browser(page)).toBeHidden();
});

test('the card list follows the main deck, the search syntax and the card size', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	const tiles = browser(page).locator('#bd-list li[data-slug]');

	// main deck: nothing that cannot go in it
	await search(page, 't:rune or t:battlefield or t:token or t:legend');
	await expect(tiles).toHaveCount(0);
	await browser(page).getByRole('button', { name: 'All', exact: true }).click();
	await expect(tiles).not.toHaveCount(0);

	await search(page, 'c:chaos n:"called shot" foo:bar');
	// banned, so it takes the checkbox in Filters
	await expect(tiles).toHaveCount(0);
	await expect(browser(page).getByText('Banned cards are hidden')).toBeVisible();
	await browser(page).getByRole('button', { name: /Filters/ }).click();
	await page.getByLabel('Show banned cards').check();
	await page.keyboard.press('Escape');
	// a Chaos card, off this Legend's colors: the search's own color wins
	await expect(browser(page).getByText('Ignored: foo:bar')).toBeVisible();
	await expect(tiles).toHaveCount(1);
	await browser(page).getByRole('button', { name: 'Search syntax' }).click();
	await expect(page.getByRole('dialog', { name: 'Search syntax' })).toBeVisible();
	await page.keyboard.press('Escape');

	// each press is one card more or fewer in a row
	await search(page, '');
	const columns = (list: string) => page.locator(list).evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
	const before = await columns('#bd-list');
	const larger = browser(page).getByRole('button', { name: 'Larger cards' });
	await larger.click();
	expect(await columns('#bd-list')).toBe(before - 1);
	await larger.click();
	expect(await columns('#bd-list')).toBe(before - 2);
	await page.reload();
	await expect(tiles).not.toHaveCount(0);
	expect(await columns('#bd-list')).toBe(before - 2);
	await browser(page).getByRole('button', { name: 'Smaller cards' }).click();
	expect(await columns('#bd-list')).toBe(before - 1);
});

test('dragging a card shows where it can go, and dropping it there puts it there', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	const overlay = page.locator('#drop-overlay');
	const zone = (name: string) => overlay.locator('.drop-zone').filter({ hasText: name });
	const deckNow = async () => (await storedDecks(page))[0];
	/** Drags by hand: the zones exist only once the drag has started. */
	const drag = async (card: ReturnType<Page['locator']>, name: string) => {
		await card.hover();
		await page.mouse.down();
		const box = (await card.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2 + 12, { steps: 3 });
		await expect(overlay).toBeVisible();
		const to = (await zone(name).boundingBox())!;
		await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 });
	};

	await search(page, CHAMPION_NAME);
	await drag(browserTile(page, CHAMPION_NAME), 'Maybeboard');
	await expect(zone('Maybeboard')).toHaveAttribute('data-over', 'true');
	await expect(overlay.locator('.drop-zone-name')).toHaveText(['Chosen champion', 'Mainboard', 'Sideboard', 'Maybeboard']);
	await page.mouse.up();
	await expect(overlay).toHaveCount(0);
	await expect.poll(async () => (await deckNow()).maybe).toEqual([{ card: CHAMPION, qty: 1 }]);
	expect((await deckNow()).main).toEqual([]);

	// out of the Maybeboard, it moves
	const kept = deckPane(page).locator('[data-rows="maybe"] li[data-slug]');
	await kept.scrollIntoViewIfNeeded();
	await drag(kept, 'Chosen champion');
	await page.mouse.up();
	await expect.poll(async () => (await deckNow()).champion).toBe(CHAMPION);
	expect((await deckNow()).main).toEqual([]);
	expect((await deckNow()).maybe).toEqual([]);

	// out of the deck altogether, one copy or all
	await browserTile(page, CHAMPION_NAME).getByRole('link').click();
	await browserTile(page, CHAMPION_NAME).getByRole('link').click();
	const inMain = deckPane(page).locator('ul[data-rows="main"] li[data-slug]');
	await inMain.scrollIntoViewIfNeeded();
	await drag(inMain, 'Remove 1');
	await page.mouse.up();
	await expect.poll(async () => (await deckNow()).main).toEqual([{ card: CHAMPION, qty: 1 }]);
	await browserTile(page, CHAMPION_NAME).getByRole('link').click();
	await inMain.scrollIntoViewIfNeeded();
	await drag(inMain, 'Remove all');
	await page.mouse.up();
	await expect.poll(async () => (await deckNow()).main).toEqual([]);

	// a battlefield has its own places, and letting go elsewhere changes nothing
	await browser(page).getByRole('button', { name: 'Battlefields', exact: true }).click();
	await search(page, '');
	await drag(browser(page).locator('#bd-list li[data-slug]').first(), 'Battlefield');
	await expect(overlay.locator('.drop-zone-name')).toHaveText(['Battlefield', 'Maybeboard']);
	await page.mouse.move(300, 20);
	await page.mouse.up();
	await expect(overlay).toHaveCount(0);
	expect((await deckNow()).battlefields).toEqual([]);
});

test('the card list and the deck are sorted apart, and remember it', async ({ page }) => {
	await seedDecks(page, [legalDeck('x', 'Fox Legal')]);
	await openDeck(page, 'x');
	const main = deckPane(page).locator('[data-rows="main"] li[data-slug]');
	const slugs = () => main.evaluateAll((rows: Element[]) => rows.map((row) => (row as HTMLElement).dataset.slug));
	const byName = await slugs();
	await deckPane(page).getByRole('button', { name: /reverse the order/ }).click();
	expect(await slugs()).toEqual(byName.slice().reverse());
	await browser(page).getByRole('combobox', { name: 'Sort' }).selectOption('Energy');
	await page.reload();
	await expect(browser(page).getByRole('combobox', { name: 'Sort' })).toHaveValue('energy');
	await expect(deckPane(page).getByRole('combobox', { name: 'Sort' })).toHaveValue('name');
	expect(await slugs()).toEqual(byName.slice().reverse());
});

test('a deck saved when the champion counted in the main deck opens with 39 and its champion', async ({ page }) => {
	const now = legalDeck('x', 'Fox Legal');
	await seedDecks(page, [{ ...now, schemaVersion: 1, main: [...now.main, { card: CHAMPION, qty: 1 }] }]);
	await openDeck(page, 'x');
	await expect(ledger(page, 'Main')).toContainText('39/39');
	await expect(page.locator(`[data-champion-face] > [data-slug="${CHAMPION}"]`)).toBeVisible();
	await expect(verdict(page)).toContainText('Legal');
	await expect(deckPane(page).locator(`ul[data-rows="main"] li[data-slug="${CHAMPION}"]`)).toHaveCount(0);
});

test('hovering the runes shows the Power of each color in the deck', async ({ page }) => {
	await seedDecks(page, [{ ...emptyDeck('x', 'Fresh Fox', LEGEND), champion: CHAMPION, main: [{ card: CHAMPION, qty: 2 }] }]);
	await openDeck(page, 'x');
	const note = page.getByRole('note', { name: "Power in the main deck's costs" });
	await expect(note).toBeHidden();
	await page.locator('.rune-cap').hover();
	await expect(note).toBeVisible();
	await expect(note.locator('[data-power="calm"]')).toHaveText(/Calm\s*3 cards\s*3/); // Ahri, Alluring costs 1 Calm
});

test('battlefields lie down when nothing else is listed', async ({ page }) => {
	await seedDecks(page, [emptyDeck('x', 'Fresh Fox', LEGEND)]);
	await openDeck(page, 'x');
	const first = browser(page).locator('#bd-list li[data-slug]').first();
	const lies = async () => {
		const box = (await first.boundingBox())!;
		return box.width > box.height;
	};
	expect(await lies()).toBe(false);
	await browser(page).getByRole('button', { name: 'Battlefields', exact: true }).click();
	await expect.poll(lies).toBe(true);
	await browser(page).getByRole('button', { name: 'All', exact: true }).click();
	await expect.poll(lies).toBe(false);
});

test('scrolling down hides the top bars, and the pointer at the top edge brings them over', async ({ page }) => {
	await seedDecks(page, [legalDeck('l')]);
	await openDeck(page, 'l');
	const bar = page.locator('.deck-bar');
	const header = page.locator('.site-header');
	const list = page.locator('#deck-browser');
	const top = async () => (await list.boundingBox())!.y;
	const start = await top();

	await list.hover({ position: { x: 200, y: 400 } });
	await page.mouse.wheel(0, 600);
	await expect(bar).not.toBeInViewport();
	await expect(header).not.toBeInViewport();
	await expect.poll(top).toBeLessThan(start - 60);
	const grown = await top();

	await page.mouse.move(400, 5);
	await expect(header).toBeInViewport({ ratio: 1 });
	await expect(bar).toBeInViewport({ ratio: 1 });
	expect(await top()).toBe(grown); // laid over: nothing moves
	await page.getByRole('button', { name: 'Copy decklist' }).hover();
	await expect(bar).toBeInViewport({ ratio: 1 });
	await page.mouse.move(400, 600);
	await expect(bar).not.toBeInViewport();

	// a filter change returns the list to its top without moving the page
	await search(page, 'ahri');
	await expect(bar).not.toBeInViewport();
	await search(page, '');
	await page.mouse.wheel(0, -200);
	await expect.poll(top).toBe(start);
	await expect(bar).toBeInViewport({ ratio: 1 });
});

test('the tabs at the top of the deck scroll to their place, and the site bars stay', async ({ page }) => {
	await seedDecks(page, [legalDeck('x', 'Fox Legal')]);
	await openDeck(page, 'x');
	const stats = deckPane(page).getByRole('region', { name: 'Stats' });
	await expect(stats).not.toBeInViewport();
	await ledger(page, 'Stats').click();
	await expect(stats).toBeInViewport({ ratio: 0.9 });
	await expect(stats).toBeFocused();
	await expect(ledger(page, 'Stats')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('body')).not.toHaveAttribute('data-bars');
	await ledger(page, 'Champion').click();
	const champion = deckPane(page).getByRole('group', { name: 'Champion' });
	await expect(champion).toBeInViewport({ ratio: 0.9 });
	await expect(champion).toBeFocused();
	// a place is put right under the pinned tabs, with nothing of it covered
	await ledger(page, 'Main').click();
	const gap = () => page.evaluate(() => document.querySelector('[aria-labelledby="sheet-main-title"]')!.getBoundingClientRect().top - document.querySelector('#deck-ledger')!.getBoundingClientRect().bottom);
	await expect.poll(async () => Math.abs(await gap())).toBeLessThan(2);
});
