// A deck as a plain text list (deck-manager spec, "Copy the decklist"), in the
// form Rift Atlas reads: its headers, then "3 Card Name" lines. It accepts no
// other header, not even one it does not know, so the Maybeboard is left out.
// importDeckList (deck-import.ts) reads the same text back.
import type { Deck, DeckSlot } from './deck.ts';
import type { DeckRuleIndexes } from './deck-rules.ts';

/** Lists write a Legend with its champion: "LeBlanc, Deceiver" for the card
 *  the catalog calls "Deceiver", and never the catalog's ", Starter". */
function listName(slug: string, idx: DeckRuleIndexes): string {
	const name = idx.names[slug] ?? slug;
	const info = idx.cards[slug];
	if (!info?.types.includes('legend')) return name;
	const title = name.replace(/,\s*starter$/i, '');
	const champion = info.tags.find((tag) => idx.championTags.includes(tag)) ?? info.tags[0];
	return champion ? `${champion}, ${title}` : title;
}

export function deckListText(deck: Deck, idx: DeckRuleIndexes): string {
	const sections: Array<[string, DeckSlot[]]> = [
		['Legend', deck.legend],
		['Champion', deck.champion ? [{ card: deck.champion, qty: 1 }] : []],
		['MainDeck', deck.main],
		['Battlefields', deck.battlefields],
		['Runes', deck.rune],
		['Sideboard', deck.side],
	];
	return sections
		.filter(([, slots]) => slots.length > 0)
		.map(([header, slots]) => `${header}:\n${slots.map((slot) => `${slot.qty} ${listName(slot.card, idx)}`).join('\n')}\n`)
		.join('\n');
}
