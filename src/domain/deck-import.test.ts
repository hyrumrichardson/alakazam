import { describe, expect, it } from 'vitest';
import { importDeckList } from './deck-import.ts';
import type { CardInfo, DeckRuleIndexes } from './deck-rules.ts';

const info = (types: string[], extra: Partial<CardInfo> = {}): CardInfo => ({
	types,
	superTypes: [],
	domains: ['mind'],
	tags: [],
	maxCopiesOverride: null,
	banned: false,
	...extra,
});

const CARDS: Array<[slug: string, name: string, info: CardInfo]> = [
	['deceiver', 'Deceiver', info(['legend'], { tags: ['LeBlanc'], domains: ['mind', 'order'] })],
	['lady', 'Lady of Luminosity, Starter', info(['legend'], { tags: ['Lux'] })],
	['everywhere', 'LeBlanc, Everywhere At Once', info(['unit'], { superTypes: ['champion'], tags: ['LeBlanc'] })],
	['kaisa', 'Kai’Sa, Survivor', info(['unit'], { superTypes: ['champion'], tags: ['Kai’Sa'] })],
	...Array.from({ length: 13 }, (_, i): [string, string, CardInfo] => [`unit-${i}`, `Unit Number ${i}`, info(['unit'])]),
	['tailed', 'Thousand-Tailed Watcher', info(['unit'])],
	['hillock', 'Windswept Hillock', info(['battlefield'])],
	['monument', 'Forgotten Monument', info(['battlefield'])],
	['lab', 'Dusk Rose Lab', info(['battlefield'])],
	['mind-rune', 'Mind Rune', info(['rune'])],
	['order-rune', 'Order Rune', info(['rune'], { domains: ['order'] })],
	['sprite', 'Sprite', info(['other'])],
];

const IDX: DeckRuleIndexes = {
	cards: Object.fromEntries(CARDS.map(([slug, , card]) => [slug, card])),
	names: Object.fromEntries(CARDS.map(([slug, name]) => [slug, name])),
	championTags: ['LeBlanc', 'Kai’Sa'],
};

const MAIN = Array.from({ length: 13 }, (_, i) => `3 Unit Number ${i}`).join('\n');
const FULL = `Legend:
1 LeBlanc, Deceiver

Champion:
1 LeBlanc, Everywhere At Once

Main Deck:
${MAIN}

Battlefields:
1 Windswept Hillock
1 Forgotten Monument
1 Dusk Rose Lab

Rune Pool:
5 Mind Rune
7 Order Rune

Sideboard:
3 Thousand-Tailed Watcher
3 Kai'Sa, Survivor
3 Unit Number 1
1 Unit Number 2
`;

const read = (text: string) => importDeckList(text, IDX);

describe('importDeckList', () => {
	it('reads a complete list without complaints, the Champion apart from the other 39', () => {
		const { deck, matched, unmatched, warnings } = read(FULL);
		expect(unmatched).toEqual([]);
		expect(warnings).toEqual([]);
		expect(matched).toBe(66);
		expect(deck.name).toBe('LeBlanc, Deceiver');
		expect(deck.legend).toEqual([{ card: 'deceiver', qty: 1 }]);
		expect(deck.champion).toBe('everywhere');
		expect(deck.main.map((s) => s.card)).not.toContain('everywhere');
		expect(deck.main.reduce((n, s) => n + s.qty, 0)).toBe(39);
		expect(deck.rune).toEqual([{ card: 'mind-rune', qty: 5 }, { card: 'order-rune', qty: 7 }]);
		expect(deck.side).toContainEqual({ card: 'unit-1', qty: 3 });
	});

	it('reads the same deck under other headers and Windows line ends', () => {
		const other = FULL.replace('Main Deck:', 'MainDeck (39)')
			.replace('Rune Pool:', 'RUNES:')
			.replace('Sideboard:', 'Side Deck: 10')
			.replaceAll('\n', '\r\n');
		expect(read(other)).toEqual(read(FULL));
	});

	it.each(['3 thousand tailed watcher', '3x THOUSAND-TAILED WATCHER', '3 x Thousand–Tailed  Watcher', '3 Thousand-Tailed Watcher (OGN-123)'])('matches "%s"', (line) => {
		expect(read(`Main:\n${line}`).deck.main).toEqual([{ card: 'tailed', qty: 3 }]);
	});

	it.each(['Deceiver', 'LeBlanc - Deceiver', '1 leblanc deceiver'])('finds a Legend written "%s"', (line) => {
		expect(read(line).deck.legend).toEqual([{ card: 'deceiver', qty: 1 }]);
	});

	it('finds a Starter Legend by the name players use', () => {
		expect(read('1 Lux, Lady of Luminosity').deck.legend).toEqual([{ card: 'lady', qty: 1 }]);
	});

	it('lists what it could not match by line, and keeps the rest', () => {
		const { deck, unmatched } = read('Main Deck:\n3 Unit Number 1\n2 Unit Nmber 2\n\n1 Sprite\n0 Unit Number 3\n99 Unit Number 4');
		expect(deck.main).toEqual([{ card: 'unit-1', qty: 3 }]);
		expect(unmatched).toEqual([
			{ line: 3, text: '2 Unit Nmber 2', why: 'no card with this name' },
			{ line: 5, text: '1 Sprite', why: 'this card does not go in a deck' },
			{ line: 6, text: '0 Unit Number 3', why: 'not a usable count' },
			{ line: 7, text: '99 Unit Number 4', why: 'not a usable count' },
		]);
	});

	it('does not guess between two cards that share a name', () => {
		const twins = { ...IDX, names: { ...IDX.names, 'unit-0': 'Twin', 'unit-1': 'Twin' } };
		expect(importDeckList('1 Twin', twins).unmatched[0]?.why).toBe('more than one card fits this name');
	});

	it('warns about every count that is off', () => {
		expect(read('Main Deck:\n3 Unit Number 1').warnings).toEqual([
			'Legend: 0, expected 1',
			'Champion: 0, expected 1',
			'Main deck: 3, expected 39',
			'Battlefields: 0, expected 3',
			'Runes: 0, expected 12',
			'Side deck: 0, expected 10',
		]);
	});

	it('moves a card listed under the wrong header, and says so', () => {
		const { deck, warnings } = read('Main Deck:\n5 Mind Rune');
		expect(deck.main).toEqual([]);
		expect(deck.rune).toEqual([{ card: 'mind-rune', qty: 5 }]);
		expect(warnings).toContain('Mind Rune was moved to Rune deck');
	});

	it('adds up a card listed twice in one section', () => {
		expect(read('Main Deck:\n1 Unit Number 1\n2 Unit Number 1').deck.main).toEqual([{ card: 'unit-1', qty: 3 }]);
	});

	it("keeps another Legend's champion in the main deck but not in the zone", () => {
		const { deck, warnings } = read(FULL.replace('1 LeBlanc, Everywhere At Once', "1 Kai'Sa, Survivor"));
		expect(deck.champion).toBeUndefined();
		expect(deck.main).toContainEqual({ card: 'kaisa', qty: 1 });
		expect(warnings).toEqual(["Kai’Sa, Survivor cannot be this Legend's Champion", 'Main deck: 40, expected 39']);
	});
});
