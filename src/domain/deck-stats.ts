// The numbers of the deck sheet's Stats section (deck-manager spec, "The deck's
// stats close the sheet"): what the main deck and the chosen champion cost and
// are made of, by copy. The side deck and the Maybeboard never count.
import type { Deck } from './deck.ts';
import { byRuneOrder, runeCopiesFor } from './deck-editing.ts';
import type { DeckRuleIndexes } from './deck-rules.ts';
import type { GridEntry } from './grid-item.ts';
import { powerCosts } from './power-costs.ts';

export const STAT_TYPES = ['unit', 'spell', 'gear'] as const;
export type StatType = (typeof STAT_TYPES)[number];
export type TypeCounts = Record<StatType, number>;

/** The curve's last column holds this Energy cost and everything over it. */
export const CURVE_TOP = 7;
/** Cards drawn at the start of a game, before any are put back. */
export const OPENING_HAND = 4;
/** The most Energy the first turn's two runes pay for. */
export const EARLY_ENERGY = 2;

export interface CurveColumn {
	label: string;
	total: number;
	types: TypeCounts;
}

export interface ColorRow {
	/** One color, or the several a card has; none for a card without a color. */
	colors: string[];
	cards: number;
	power: number;
	/** Runes of the color; null for a row that is not one color. */
	runes: number | null;
}

export interface DeckStats {
	/** Copies counted: the main deck and the champion. */
	cards: number;
	types: TypeCounts;
	curve: CurveColumn[];
	/** Null while nothing in the deck has the figure. */
	averageEnergy: number | null;
	averageMight: number | null;
	power: number;
	/** Chance (0 to 1) that the opening hand holds a card of `EARLY_ENERGY` or
	 *  less. The champion is not drawn, so it is left out. Null with too few cards. */
	earlyPlay: number | null;
	colors: ColorRow[];
}

const noTypes = (): TypeCounts => ({ unit: 0, spell: 0, gear: 0 });

/** Chance of at least one of `hits` cards among `draws` from a deck of `size`. */
export function drawChance(size: number, hits: number, draws: number): number {
	let miss = 1;
	for (let i = 0; i < draws; i++) miss *= Math.max(0, size - hits - i) / (size - i);
	return 1 - miss;
}

export function deckStats(deck: Deck, bySlug: ReadonlyMap<string, GridEntry>, idx: DeckRuleIndexes): DeckStats {
	const types = noTypes();
	const curve: CurveColumn[] = Array.from({ length: CURVE_TOP + 1 }, (_, i) => ({ label: i === CURVE_TOP ? `${i}+` : String(i), total: 0, types: noTypes() }));
	const colors = new Map<string, ColorRow>();
	const energy = { sum: 0, cards: 0 };
	const might = { sum: 0, cards: 0 };
	let cards = 0;
	let drawn = 0;
	let early = 0;

	const row = (of: string[]): ColorRow => {
		const key = of.join();
		const found = colors.get(key) ?? { colors: of, cards: 0, power: 0, runes: of.length === 1 ? runeCopiesFor(deck, idx, of[0]!) : null };
		colors.set(key, found);
		return found;
	};
	const count = (slug: string, qty: number, inDeck: boolean) => {
		const entry = bySlug.get(slug);
		const type = STAT_TYPES.find((t) => entry?.types.includes(t));
		if (!entry || !type) return;
		cards += qty;
		types[type] += qty;
		if (inDeck) drawn += qty;
		if (entry.energy != null) {
			energy.sum += entry.energy * qty;
			energy.cards += qty;
			const column = curve[Math.min(CURVE_TOP, entry.energy)]!;
			column.total += qty;
			column.types[type] += qty;
			if (inDeck && entry.energy <= EARLY_ENERGY) early += qty;
		}
		if (type === 'unit' && entry.might != null) {
			might.sum += entry.might * qty;
			might.cards += qty;
		}
		row((entry.domains ?? []).slice().sort(byRuneOrder)).cards += qty;
	};

	for (const slot of deck.main) count(slot.card, slot.qty, true);
	if (deck.champion) count(deck.champion, 1, false);
	for (const cost of powerCosts(deck, bySlug)) row(cost.colors).power = cost.power;
	// a color the runes pay for shows even when no card has it
	for (const slot of deck.rune) for (const domain of idx.cards[slot.card]?.domains ?? []) row([domain]);

	const rank = (r: ColorRow) => r.colors.length || Infinity; // no color last
	return {
		cards,
		types,
		curve,
		averageEnergy: energy.cards ? energy.sum / energy.cards : null,
		averageMight: might.cards ? might.sum / might.cards : null,
		power: [...colors.values()].reduce((sum, r) => sum + r.power, 0),
		earlyPlay: drawn >= OPENING_HAND ? drawChance(drawn, early, OPENING_HAND) : null,
		colors: [...colors.values()].sort((a, b) => (rank(a) === rank(b) ? byRuneOrder(a.colors.join(), b.colors.join()) : rank(a) - rank(b))),
	};
}
