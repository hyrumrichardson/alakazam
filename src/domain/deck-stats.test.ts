import { expect, it } from 'vitest';
import { createDeck } from './deck.ts';
import type { CardInfo, DeckRuleIndexes } from './deck-rules.ts';
import { deckStats, drawChance } from './deck-stats.ts';
import type { GridEntry } from './grid-item.ts';

const card = (slug: string, type: string, extra: Partial<GridEntry>): [string, GridEntry] => [slug, { slug, name: slug, meta: '', art: null, types: [type], rarities: [], sets: [], variants: 1, text: '', ...extra }];
const CARDS = new Map([
	card('ahri', 'unit', { energy: 4, might: 4, power: 1, domains: ['calm'] }),
	card('cub', 'unit', { energy: 2, might: 2, domains: ['calm'] }),
	card('bolt', 'spell', { energy: 0, power: 2, domains: ['mind'] }),
	card('both', 'gear', { energy: 9, power: 1, domains: ['mind', 'calm'] }),
	card('plain', 'gear', { energy: 7 }),
	card('sided', 'unit', { energy: 1, might: 9, power: 4, domains: ['calm'] }),
]);
const rune = (domain: string): CardInfo => ({ types: ['rune'], superTypes: [], domains: [domain], tags: [], maxCopiesOverride: null, banned: false });
const IDX: DeckRuleIndexes = { cards: { 'calm-rune': rune('calm'), 'body-rune': rune('body') }, names: {}, championTags: [] };

it('counts the main deck and the champion by copy, and nothing else', () => {
	const stats = deckStats(
		{
			...createDeck('t', 'd', ''),
			champion: 'ahri',
			main: [
				{ card: 'cub', qty: 3 },
				{ card: 'bolt', qty: 2 },
				{ card: 'both', qty: 1 },
				{ card: 'plain', qty: 1 },
				{ card: 'unknown', qty: 2 },
			],
			rune: [
				{ card: 'calm-rune', qty: 8 },
				{ card: 'body-rune', qty: 4 },
			],
			side: [{ card: 'sided', qty: 3 }],
			maybe: [{ card: 'sided', qty: 3 }],
		},
		CARDS,
		IDX,
	);
	expect(stats.cards).toBe(8);
	expect(stats.types).toEqual({ unit: 4, spell: 2, gear: 2 });
	expect(stats.curve.map((c) => [c.label, c.total])).toEqual([['0', 2], ['1', 0], ['2', 3], ['3', 0], ['4', 1], ['5', 0], ['6', 0], ['7+', 2]]);
	expect(stats.averageEnergy).toBeCloseTo((4 + 6 + 0 + 9 + 7) / 8);
	expect(stats.averageMight).toBeCloseTo((4 + 6) / 4);
	expect(stats.power).toBe(6);
	expect(stats.earlyPlay).toBe(1); // 5 of the 7 drawn from: a hand of 4 cannot miss
	expect(stats.colors).toEqual([
		{ colors: ['body'], cards: 0, power: 0, runes: 4 },
		{ colors: ['calm'], cards: 4, power: 1, runes: 8 },
		{ colors: ['mind'], cards: 2, power: 4, runes: 0 },
		{ colors: ['calm', 'mind'], cards: 1, power: 1, runes: null },
		{ colors: [], cards: 1, power: 0, runes: null },
	]);
});

it('an empty deck has no averages and no chances', () => {
	expect(deckStats(createDeck('t', 'd', ''), CARDS, IDX)).toMatchObject({ cards: 0, averageEnergy: null, averageMight: null, power: 0, earlyPlay: null, colors: [] });
});

it('draws without putting cards back', () => {
	expect(drawChance(39, 3, 4)).toBeCloseTo(1 - (36 * 35 * 34 * 33) / (39 * 38 * 37 * 36));
	expect(drawChance(10, 0, 4)).toBe(0);
});
