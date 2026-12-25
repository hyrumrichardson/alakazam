import { describe, expect, it } from 'vitest';
import { createDeck, type Deck } from './deck.ts';
import { dropCard, dropZones } from './deck-drop.ts';
import { signatureFits, type CardInfo, type DeckRuleIndexes } from './deck-rules.ts';
import { decodeDeck, encodeDeck } from './deck-share.ts';

const info = (types: string[], extra: Partial<CardInfo> = {}): CardInfo => ({ types, superTypes: [], domains: ['calm'], tags: [], maxCopiesOverride: null, banned: false, ...extra });
const IDX: DeckRuleIndexes = {
	cards: {
		fox: info(['legend'], { tags: ['Ahri'] }),
		monk: info(['legend'], { tags: ['Lee Sin'] }),
		ahri: info(['unit'], { superTypes: ['champion'], tags: ['Ahri', 'Ionia'] }),
		lee: info(['unit'], { superTypes: ['champion'], tags: ['Lee Sin', 'Ionia'] }),
		bolt: info(['spell']),
		foxfire: info(['spell'], { superTypes: ['signature'], tags: ['Ahri'] }),
		rage: info(['spell'], { superTypes: ['signature'], tags: ['Lee Sin'] }),
		field: info(['battlefield']),
		'calm-rune': info(['rune']),
		buff: info(['other']),
	},
	names: {},
	championTags: ['Ahri', 'Ionia', 'Lee Sin'],
};
const DECK: Deck = { ...createDeck('Fox', 'd', ''), legend: [{ card: 'fox', qty: 1 }] };
const targets = (slug: string, deck = DECK, from: Parameters<typeof dropZones>[3] = null) => dropZones(deck, IDX, slug, from).map((zone) => zone.target);

describe('dropZones', () => {
	it('offers each kind of card its own places', () => {
		expect(targets('bolt')).toEqual(['main', 'side', 'maybe']);
		expect(targets('field')).toEqual(['battlefields', 'maybe']);
		expect(targets('fox')).toEqual(['legend', 'maybe']);
		expect(targets('calm-rune')).toEqual(['rune']);
		expect(targets('buff')).toEqual([]);
	});

	it('offers Chosen champion only to a champion of the Legend, not already chosen', () => {
		expect(targets('ahri')).toEqual(['champion', 'main', 'side', 'maybe']);
		expect(targets('lee')).toEqual(['main', 'side', 'maybe']);
		expect(targets('ahri', { ...DECK, legend: [] })).toEqual(['main', 'side', 'maybe']);
		expect(targets('ahri', { ...DECK, champion: 'ahri' })).toEqual(['main', 'side', 'maybe']);
		expect(targets('ahri', { ...DECK, champion: 'ahri' }, 'champion')).toEqual(['main', 'side', 'maybe', 'remove-one']);
	});

	it('leaves out where the card came from, and says why a place is full', () => {
		expect(targets('bolt', { ...DECK, main: [{ card: 'bolt', qty: 1 }] }, 'main')).toEqual(['side', 'maybe', 'remove-one']);
		const full = dropZones({ ...DECK, main: [{ card: 'bolt', qty: 3 }] }, IDX, 'bolt');
		expect(full.map((zone) => [zone.count, zone.refusal])).toEqual([['3 / 39', 'copy limit 3'], ['0 / 10', ''], ['0 cards', '']]);
	});
});

describe('dropCard', () => {
	it('adds a copy from the browser and moves one from the deck', () => {
		const added = dropCard(DECK, IDX, 'maybe', 'bolt').deck;
		expect(added.maybe).toEqual([{ card: 'bolt', qty: 1 }]);
		const moved = dropCard(added, IDX, 'main', 'bolt', 'maybe').deck;
		expect(moved.maybe).toEqual([]);
		expect(moved.main).toEqual([{ card: 'bolt', qty: 1 }]);
	});

	it('takes one copy or all of them out of where the card was dragged from', () => {
		const deck = { ...DECK, main: [{ card: 'ahri', qty: 3 }], side: [{ card: 'ahri', qty: 1 }], champion: 'ahri' };
		expect(dropZones(deck, IDX, 'ahri', 'main').slice(-2).map((zone) => [zone.target, zone.count])).toEqual([['remove-one', '1 of 3'], ['remove-all', '3 of 3']]);
		expect(dropCard(deck, IDX, 'remove-one', 'ahri', 'main').deck.main).toEqual([{ card: 'ahri', qty: 2 }]);
		const gone = dropCard(deck, IDX, 'remove-all', 'ahri', 'main').deck;
		expect(gone.main).toEqual([]);
		expect(gone.side).toEqual(deck.side);
		expect(targets('ahri', deck)).not.toContain('remove-one'); // from the browser there is nothing to take
	});

	it('a refused move changes nothing', () => {
		const deck = { ...DECK, main: [{ card: 'bolt', qty: 3 }], side: [{ card: 'bolt', qty: 1 }] };
		const result = dropCard(deck, IDX, 'main', 'bolt', 'side');
		expect(result.verdict.ok).toBe(false);
		expect(result.deck).toBe(deck);
	});

	it('chooses a champion, also when all its copies are in the main deck', () => {
		expect(dropCard(DECK, IDX, 'champion', 'ahri').deck).toMatchObject({ champion: 'ahri', main: [] });
		const full = { ...DECK, main: [{ card: 'ahri', qty: 3 }] };
		expect(dropCard(full, IDX, 'champion', 'ahri').deck).toMatchObject({ champion: 'ahri', main: [{ card: 'ahri', qty: 2 }] });
		expect(dropCard(full, IDX, 'champion', 'ahri', 'main').deck).toMatchObject({ champion: 'ahri', main: [{ card: 'ahri', qty: 2 }] });
	});

	it('moves the champion out of its place, and counts it against the copy limit', () => {
		const deck = { ...DECK, champion: 'ahri', main: [{ card: 'ahri', qty: 2 }] };
		expect(dropCard(deck, IDX, 'main', 'ahri').verdict.why).toBe('copy limit 3');
		const moved = dropCard(deck, IDX, 'main', 'ahri', 'champion').deck;
		expect(moved.champion).toBeUndefined();
		expect(moved.main).toEqual([{ card: 'ahri', qty: 3 }]);
		expect(dropCard(deck, IDX, 'remove-one', 'ahri', 'champion').deck).toMatchObject({ main: deck.main });
	});

	it('another Legend replaces the placed one; the same one is refused', () => {
		expect(dropCard(DECK, IDX, 'legend', 'monk').deck.legend).toEqual([{ card: 'monk', qty: 1 }]);
		expect(dropCard(DECK, IDX, 'legend', 'fox').verdict.ok).toBe(false);
	});
});

describe('signatureFits', () => {
	it('a signature card belongs to its own champion\'s Legend; other cards always fit', () => {
		const fits = (slug: string, legend?: string) => signatureFits(IDX.cards[slug]!, legend ? IDX.cards[legend] : undefined, IDX.championTags);
		expect(fits('foxfire', 'fox')).toBe(true);
		expect(fits('rage', 'fox')).toBe(false);
		expect(fits('rage')).toBe(true);
		expect(fits('bolt', 'fox')).toBe(true);
	});
});

it('a share link carries the Maybeboard, and leaves it out when empty', async () => {
	const maybe = [{ card: 'bolt', qty: 2 }];
	expect((await decodeDeck(await encodeDeck({ ...DECK, maybe }))).deck.maybe).toEqual(maybe);
	expect((await decodeDeck(await encodeDeck(DECK))).deck.maybe).toBeUndefined();
});
