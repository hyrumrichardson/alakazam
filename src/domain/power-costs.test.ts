import { expect, it } from 'vitest';
import { createDeck } from './deck.ts';
import type { GridEntry } from './grid-item.ts';
import { powerCosts } from './power-costs.ts';

const card = (slug: string, domains: string[], power?: number): [string, GridEntry] => [slug, { slug, name: slug, meta: '', art: null, types: ['unit'], rarities: [], sets: [], variants: 1, text: '', domains, power }];
const CARDS = new Map([card('ahri', ['calm'], 1), card('bolt', ['mind'], 2), card('free', ['mind']), card('both', ['mind', 'calm'], 2), card('sided', ['calm'], 4)]);

it('adds up Power by color over the main deck and the champion, by copy', () => {
	const deck = {
		...createDeck('t', 'd', ''),
		champion: 'ahri',
		main: [
			{ card: 'ahri', qty: 2 },
			{ card: 'bolt', qty: 3 },
			{ card: 'free', qty: 3 },
			{ card: 'both', qty: 1 },
			{ card: 'unknown', qty: 1 },
		],
		side: [{ card: 'sided', qty: 3 }],
		maybe: [{ card: 'sided', qty: 3 }],
	};
	expect(powerCosts(deck, CARDS)).toEqual([
		{ colors: ['calm'], power: 3, cards: 3 },
		{ colors: ['mind'], power: 6, cards: 3 },
		{ colors: ['calm', 'mind'], power: 2, cards: 1 },
	]);
	expect(powerCosts(createDeck('t', 'd', ''), CARDS)).toEqual([]);
});
