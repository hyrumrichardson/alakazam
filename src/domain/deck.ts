// Deck domain: construction rules, deck shape, and section metadata.
// Client- and Node-safe: no data imports — pages pass in what they have.

/** Riftbound constructed deckbuilding limits (design.md D3). One source of
 *  truth for both the page UI and the legality checker; bump here when the
 *  official rules change. */
export const DECK_RULES = {
	/** Legends in the Legend zone. */
	legends: 1,
	/** Cards in the main deck, beside the chosen champion. */
	mainSize: 39,
	/** Cards in the rune deck. */
	runeSize: 12,
	/** Battlefields, all distinct. */
	battlefieldCount: 3,
	/** Side deck maximum (raised 8 -> 10 by the 2026-07 tournament-rules
	 *  update; re-confirmed at archive time — design.md Open Question). */
	sideLimit: 10,
	/** Copies of any one card name, per deck that carries the cap (main and
	 *  side; the rune deck is uncapped — any ratio of the legend's colors). */
	maxCopies: 3,
} as const;

/** 2: the chosen champion is a card of its own; in 1 its copy was also in `main`. */
export const DECK_SCHEMA_VERSION = 2;

/** Longest deck name the editor saves; the creation modal's `maxlength` is the
 *  same number (spec: deck names stay valid when renamed). */
export const DECK_NAME_MAX = 80;

/** A deck name as it is saved: trimmed and clamped to `DECK_NAME_MAX`.
 *  Blank input gives '' — callers treat that as "keep the old name". */
export function cleanDeckName(raw: string): string {
	return raw.trim().slice(0, DECK_NAME_MAX).trimEnd();
}

/** One section of a deck: distinct cards with their copy counts. */
export interface DeckSlot {
	/** Index card slug (the site's stable card address everywhere else). */
	card: string;
	qty: number;
}

/** What a printed deck label says beyond the deck's name and colors
 *  (battlebox spec). Typed by the player; every part may be blank. */
export interface DeckLabel {
	archetype: string;
	subArchetype: string;
	/** Where the label's QR code leads. */
	link: string;
	/** 1 to 5 each; absent is unrated. */
	ratings: Partial<Record<'complex' | 'proactive' | 'interactive', number>>;
	/** One per line. */
	keyCards: string;
	/** One per line. */
	tips: string;
}

export interface Deck {
	id: string;
	name: string;
	createdAt: string;
	updatedAt: string;
	schemaVersion: number;
	legend: DeckSlot[];
	battlefields: DeckSlot[];
	main: DeckSlot[];
	rune: DeckSlot[];
	side: DeckSlot[];
	/** Cards being considered. Not a section: they count toward nothing. Absent on
	 *  decks stored before it existed. */
	maybe?: DeckSlot[];
	/** The chosen champion: one copy of this champion unit, beside the Legend and
	 *  not in `main` (further copies are ordinary main-deck cards). */
	champion?: string;
	/** Optional: absent until the player fills in the deck's label. Not part of share links. */
	label?: DeckLabel;
}

export type SectionKey = 'legend' | 'battlefields' | 'main' | 'rune' | 'side';

export const SECTION_KEYS: SectionKey[] = ['legend', 'battlefields', 'main', 'rune', 'side'];

export const SECTION_LABELS: Record<SectionKey, string> = {
	legend: 'Legend',
	battlefields: 'Battlefields',
	main: 'Main deck',
	rune: 'Rune deck',
	side: 'Side deck',
};

/** Every place in a deck that holds cards: its sections and the Maybeboard. */
export type DeckArea = SectionKey | 'maybe';

export const AREA_LABELS: Record<DeckArea, string> = { ...SECTION_LABELS, maybe: 'Maybeboard' };

export function slotsOf(deck: Deck, area: DeckArea): DeckSlot[] {
	return deck[area] ?? [];
}

export const SECTION_ORDER: Record<SectionKey, number> = {
	legend: 0,
	battlefields: 1,
	main: 2,
	rune: 3,
	side: 4,
};

/** Card types each section accepts (deck-manager: sections accept only the
 *  right card type). 'main' and 'side' share the main-deck-legal types. */
export const SECTION_CARD_TYPES: Record<SectionKey, string[]> = {
	legend: ['legend'],
	battlefields: ['battlefield'],
	rune: ['rune'],
	main: ['unit', 'spell', 'gear'],
	side: ['unit', 'spell', 'gear'],
};

/** A section with an exact required count shows "x / n"; capped sections show "x / ≤ n". */
export function sectionTarget(key: SectionKey): { exact: number | null; cap: number } {
	switch (key) {
		case 'legend':
			return { exact: DECK_RULES.legends, cap: DECK_RULES.legends };
		case 'battlefields':
			return { exact: DECK_RULES.battlefieldCount, cap: DECK_RULES.battlefieldCount };
		case 'main':
			return { exact: DECK_RULES.mainSize, cap: DECK_RULES.mainSize };
		case 'rune':
			return { exact: DECK_RULES.runeSize, cap: DECK_RULES.runeSize };
		case 'side':
			return { exact: null, cap: DECK_RULES.sideLimit };
	}
}

export function sectionTotal(slots: DeckSlot[]): number {
	return slots.reduce((sum, s) => sum + s.qty, 0);
}

export function deckTotalCopies(deck: Deck): number {
	return SECTION_KEYS.reduce((sum, k) => sum + sectionTotal(deck[k]), deck.champion ? 1 : 0);
}

/** A stored or shared deck in today's shape: up to version 1 the chosen
 *  champion's copy was counted in the main deck, so it is taken out of there.
 *  A pick with no copy left was already no pick. */
export function upgradeDeck(deck: Deck): Deck {
	if (deck.schemaVersion >= 2) return deck;
	const { champion, ...rest } = deck;
	const next: Deck = { ...rest, schemaVersion: DECK_SCHEMA_VERSION };
	const qty = champion ? qtyOf(deck.main, champion) : 0;
	return champion && qty > 0 ? { ...next, champion, main: setQty(deck.main, champion, qty - 1) } : next;
}

export function createDeck(name: string, id: string, now: string): Deck {
	return {
		id,
		name: name.trim(),
		createdAt: now,
		updatedAt: now,
		schemaVersion: DECK_SCHEMA_VERSION,
		legend: [],
		battlefields: [],
		main: [],
		rune: [],
		side: [],
	};
}

/** Sum of copies of one card across a section (slugs are unique rows). */
export function qtyOf(slots: DeckSlot[], slug: string): number {
	return slots.find((s) => s.card === slug)?.qty ?? 0;
}

/** Set (or clear at zero) the copy count of a card in a section, returning
 *  the updated slot array. Rows appear at qty 1 and are removed at 0. */
export function setQty(slots: DeckSlot[], slug: string, qty: number): DeckSlot[] {
	const rest = slots.filter((s) => s.card !== slug);
	return qty <= 0 ? rest : [...rest, { card: slug, qty }].sort((a, b) => a.card.localeCompare(b.card));
}
