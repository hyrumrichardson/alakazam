// Battleboxes (battlebox spec): named groups of decks from the library, sorted
// by color and archetype, and what a printed deck label says. Pure. A box holds
// deck ids only; what a label says belongs to the deck (`Deck.label`), so a deck
// in two boxes is described once. Colors are plain slugs passed in by the
// caller: nothing here knows which game they come from.

import type { Deck, DeckLabel } from './deck.ts';

export type BoxOrder = 'color' | 'archetype';

export interface Battlebox {
	id: string;
	name: string;
	/** Deck ids. An id whose deck was deleted is skipped wherever it is read. */
	decks: string[];
	/** How the box is grouped, on screen and in the printed order. */
	order: BoxOrder;
}

export interface BoxDeck {
	deck: Deck;
	/** The deck's color slugs, in the game's color order. */
	colors: string[];
	/** The Legend's title, for a label whose deck name has no second part. */
	legend: string;
	imageId: string | null;
}

export const RATINGS = [
	['complex', 'Complex'],
	['proactive', 'Proactive'],
	['interactive', 'Interactive'],
] as const;

export const MAX_RATING = 5;
export const MAX_KEY_CARDS = 4;
export const MAX_TIPS = 3;

/** Offered while typing; any other archetype can be typed. */
export const ARCHETYPES = ['Aggro', 'Battlecruiser', 'Combo', 'Control', 'Midrange', 'Prison', 'Ramp', 'Tempo'];

export const EMPTY_LABEL: DeckLabel = { archetype: '', subArchetype: '', link: '', ratings: {}, keyCards: '', tips: '' };

export function labelOf(deck: Deck): DeckLabel {
	return { ...EMPTY_LABEL, ...deck.label };
}

/** The filled lines of a multi-line field, at most `max`. */
export function filledLines(text: string, max: number): string[] {
	return text
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean)
		.slice(0, max);
}

/** "Control / Tokens", or whichever part is filled. */
export function archetypeText(label: DeckLabel): string {
	return [label.archetype.trim(), label.subArchetype.trim()].filter(Boolean).join(' / ');
}

/** "Viktor, Herald of the Arcane" prints as a big name over a small title. */
export function labelHeading(name: string, legend: string): { name: string; title: string } {
	const at = name.indexOf(',');
	const first = name.slice(0, at).trim();
	return at > 0 ? { name: first, title: name.slice(at + 1).trim() } : { name: name.trim(), title: legend };
}

export interface BoxGroup {
	key: string;
	/** Set when grouped by color. */
	colors: string[];
	/** Set when grouped by archetype; '' for decks without one. */
	archetype: string;
	decks: BoxDeck[];
}

const byName = (a: BoxDeck, b: BoxDeck) => a.deck.name.localeCompare(b.deck.name);

/** The box's decks in groups. Color groups follow the game's color order,
 *  archetypes the alphabet; decks with no color or archetype come last. */
export function groupDecks(decks: BoxDeck[], order: BoxOrder, colorOrder: readonly string[]): BoxGroup[] {
	const groups = new Map<string, BoxGroup>();
	for (const item of decks) {
		const archetype = labelOf(item.deck).archetype.trim();
		const key = order === 'color' ? item.colors.join('+') : archetype.toLowerCase();
		const group = groups.get(key) ?? { key, colors: order === 'color' ? item.colors : [], archetype: order === 'archetype' ? archetype : '', decks: [] };
		group.decks.push(item);
		groups.set(key, group);
	}
	const rank = (color: string | undefined) => (color === undefined ? -1 : colorOrder.indexOf(color));
	return [...groups.values()]
		.map((group) => ({ ...group, decks: group.decks.sort(byName) }))
		.sort((a, b) => {
			if (!a.key || !b.key) return a.key ? -1 : b.key ? 1 : 0;
			if (order === 'archetype') return a.key.localeCompare(b.key);
			for (let i = 0; i < Math.max(a.colors.length, b.colors.length); i++) {
				const diff = rank(a.colors[i]) - rank(b.colors[i]);
				if (diff) return diff;
			}
			return 0;
		});
}

/** How many decks play each color, zeros included so a gap shows. */
export function colorCounts(decks: BoxDeck[], colorOrder: readonly string[]): Array<[color: string, count: number]> {
	return colorOrder.map((color) => [color, decks.filter((d) => d.colors.includes(color)).length]);
}

export function chunk<T>(items: T[], size: number): T[][] {
	const pages: T[][] = [];
	for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
	return pages;
}
