// How much Power of each color the main deck asks for (deck-manager spec,
// "Runes show the Power they pay for"): the printed Power costs of its cards
// and of the chosen champion, by copy. Power is paid in runes of the card's own
// color. A card of two colors is printed without saying which rune pays, so its
// Power is kept apart under both. Extra costs in rules text are not counted.
import type { Deck } from './deck.ts';
import { byRuneOrder } from './deck-editing.ts';
import type { GridEntry } from './grid-item.ts';

export interface PowerCost {
	/** One color, or the two that a card's Power may be paid with. */
	colors: string[];
	power: number;
	/** Copies asking for it. */
	cards: number;
}

/** One color each first, in the runes' order, then the two-color costs. */
export function powerCosts(deck: Deck, bySlug: ReadonlyMap<string, GridEntry>): PowerCost[] {
	const costs = new Map<string, PowerCost>();
	const count = (slug: string, copies: number) => {
		const entry = bySlug.get(slug);
		if (!entry?.power) return;
		const colors = (entry.domains ?? []).slice().sort(byRuneOrder);
		const cost = costs.get(colors.join()) ?? { colors, power: 0, cards: 0 };
		costs.set(colors.join(), { colors, power: cost.power + entry.power * copies, cards: cost.cards + copies });
	};
	for (const slot of deck.main) count(slot.card, slot.qty);
	if (deck.champion) count(deck.champion, 1);
	return [...costs.values()].sort((a, b) => a.colors.length - b.colors.length || byRuneOrder(a.colors.join(), b.colors.join()));
}
