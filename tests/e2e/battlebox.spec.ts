// openspec/specs/battlebox
import { test, expect } from './fixtures';
import { emptyDeck, LEGEND, legalDeck, seedDecks, storedDecks } from './decks';

test('a battlebox is filled, labelled, regrouped and kept', async ({ page }) => {
	await seedDecks(page, [legalDeck('a', 'Ahri, Fox Tricks'), emptyDeck('b', 'No Legend')]);
	await page.goto('/battleboxes');
	await page.getByRole('textbox', { name: 'New battlebox' }).fill('Paper decks');
	await page.getByRole('button', { name: 'Create' }).click();
	await expect(page.getByRole('heading', { name: 'Paper decks' })).toBeVisible();

	await page.getByRole('checkbox', { name: /Ahri, Fox Tricks/ }).check();
	await page.getByRole('checkbox', { name: /No Legend/ }).check();
	await expect(page.getByRole('heading', { name: 'Calm + Mind 1' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'No Legend yet 1' })).toBeVisible();

	await page.getByRole('button', { name: 'Edit label for Ahri, Fox Tricks' }).click();
	await page.getByRole('combobox', { name: 'Archetype', exact: true }).fill('Tempo');
	await page.getByRole('textbox', { name: /Decklist link/ }).fill('https://example.com/fox');
	await page.getByRole('combobox', { name: 'Proactive' }).selectOption('4');
	await page.getByRole('textbox', { name: /Key cards/ }).fill('Ahri, Alluring');
	await page.getByRole('button', { name: 'Edit label for Ahri, Fox Tricks' }).click();
	expect((await storedDecks(page)).find((d) => d.id === 'a')?.label).toMatchObject({ archetype: 'Tempo', link: 'https://example.com/fox', ratings: { proactive: 4 }, keyCards: 'Ahri, Alluring' });

	await page.getByRole('button', { name: 'Archetype', exact: true }).click();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Tempo 1' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'No archetype yet 1' })).toBeVisible();

	await page.getByRole('link', { name: 'Print labels' }).click();
	const label = page.getByRole('listitem', { name: 'Ahri, Fox Tricks' });
	await expect(label.getByRole('img', { name: 'QR code for https://example.com/fox' })).toBeVisible();
	await expect(label.getByRole('img', { name: '4 of 5' })).toBeVisible();
	await expect(label.getByText('Ahri, Alluring')).toBeVisible();
	await page.getByRole('checkbox', { name: 'Key cards and tips' }).uncheck();
	await expect(label.getByText('Ahri, Alluring')).toHaveCount(0);
});

test('labels print eight to a Letter page, 5 by 12 cm, and nothing else', async ({ page }) => {
	const decks = Array.from({ length: 10 }, (_, i) => emptyDeck(`d${i}`, `Deck ${i}`, LEGEND));
	await seedDecks(page, decks);
	await page.addInitScript((ids) => {
		localStorage.setItem('alakazam-battleboxes', JSON.stringify({ version: 1, boxes: [{ id: 'x', name: 'Ten', decks: ids, order: 'color' }] }));
	}, decks.map((d) => d.id));
	await page.goto('/battleboxes/labels#b/x');
	await expect(page.getByText('10 labels on 2 pages')).toBeVisible();
	const box = (await page.getByRole('listitem', { name: 'Deck 0' }).boundingBox())!;
	const cm = 96 / 2.54;
	expect(Math.abs(box.width - 5 * cm)).toBeLessThan(2);
	expect(Math.abs(box.height - 12 * cm)).toBeLessThan(2);
	await page.emulateMedia({ media: 'print' });
	await expect(page.getByRole('navigation').first()).toBeHidden();
	await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
	const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
	expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
});

test('deleting a battlebox asks first and keeps its decks', async ({ page }) => {
	await seedDecks(page, [emptyDeck('b', 'Half Built', LEGEND)]);
	await page.goto('/battleboxes');
	await page.getByRole('textbox', { name: 'New battlebox' }).fill('Throwaway');
	await page.getByRole('button', { name: 'Create' }).click();
	await page.getByRole('button', { name: 'Delete', exact: true }).click();
	await page.getByRole('button', { name: 'Delete battlebox, keep decks' }).click();
	await expect(page.getByText('No battleboxes yet')).toBeVisible();
	expect(await storedDecks(page)).toHaveLength(1);
});
