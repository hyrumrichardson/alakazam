import { expect, it } from 'vitest';
import { createDeck } from './deck.ts';
import { deckListText } from './deck-export.ts';
import type { CardInfo, DeckRuleIndexes } from './deck-rules.ts';

const info = (types: string[], tags: string[] = []): CardInfo => ({ types, superTypes: [], domains: [], tags, maxCopiesOverride: null, banned: false });
const IDX: DeckRuleIndexes = {
	cards: { lady: info(['legend'], ['Demacia', 'Lux']), crown: info(['unit'], ['Lux']), bolt: info(['spell']), field: info(['battlefield']), rune: info(['rune']) },
	names: { lady: 'Lady of Luminosity, Starter', crown: 'Lux, Crownguard', bolt: 'Bolt', field: 'Sunny Field', rune: 'Mind Rune' },
	championTags: ['Lux'],
};

it('writes the deck under the headers Rift Atlas knows, without the Maybeboard', () => {
	const deck = {
		...createDeck('t', 'd', ''),
		legend: [{ card: 'lady', qty: 1 }],
		champion: 'crown',
		main: [{ card: 'crown', qty: 2 }, { card: 'bolt', qty: 3 }],
		battlefields: [{ card: 'field', qty: 1 }],
		rune: [{ card: 'rune', qty: 12 }],
		maybe: [{ card: 'bolt', qty: 1 }],
	};
	expect(deckListText(deck, IDX)).toBe(
		'Legend:\n1 Lux, Lady of Luminosity\n\nChampion:\n1 Lux, Crownguard\n\nMainDeck:\n2 Lux, Crownguard\n3 Bolt\n\nBattlefields:\n1 Sunny Field\n\nRunes:\n12 Mind Rune\n',
	);
});
