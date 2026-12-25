// The orders cards can be listed in, in the deck manager's card browser and in
// the deck (deck-manager spec, "Cards can be sorted"). Pure, but for the
// remembered choice.
import type { DeckSlot } from './deck.ts';
import type { GridEntry } from './grid-item.ts';
import { viewPreference } from './view-preference.ts';

export type SortKey = 'name' | 'energy' | 'might' | 'power' | 'type' | 'domain' | 'rarity' | 'set';

export interface CardSort {
	key: SortKey;
	descending: boolean;
}

export const SORT_LABELS: Record<SortKey, string> = {
	name: 'Name',
	energy: 'Energy',
	might: 'Might',
	power: 'Power',
	type: 'Type',
	domain: 'Domain',
	rarity: 'Rarity',
	set: 'Set',
};

const TYPES = ['legend', 'unit', 'spell', 'gear', 'battlefield', 'rune'];
const DOMAINS = ['fury', 'calm', 'mind', 'body', 'chaos', 'order', 'neutral', 'colorless'];
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'showcase'];

const rank = (order: string[], value: string | undefined) => {
	const at = value === undefined ? -1 : order.indexOf(value);
	return at < 0 ? undefined : at;
};

/** What a card is ordered by; undefined when it has no such thing. */
function valueOf(entry: GridEntry, key: SortKey): number | string | undefined {
	switch (key) {
		case 'name':
			return entry.name;
		case 'energy':
		case 'might':
		case 'power':
			return entry[key];
		case 'type':
			return rank(TYPES, entry.types[0]);
		case 'domain': {
			// one color first, then the cards of two, each by their first color
			const domains = entry.domains ?? [];
			const first = rank(DOMAINS, domains[0]);
			return first === undefined ? undefined : first + (domains.length > 1 ? DOMAINS.length : 0);
		}
		case 'rarity': {
			// a card also printed as a showcase is still a common
			const ranks = entry.rarities.map((rarity) => rank(RARITIES, rarity)).filter((n) => n !== undefined);
			return ranks.length ? Math.min(...ranks) : undefined;
		}
		case 'set':
			return entry.art?.setSlug || entry.sets[0];
	}
}

function compareValues(a: number | string, b: number | string): number {
	return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
}

/** Cards without the value come last either way; ties go by Energy, then name. */
export function compareCards(sort: CardSort): (a: GridEntry, b: GridEntry) => number {
	const by = (key: SortKey, descending: boolean) => (a: GridEntry, b: GridEntry) => {
		const [x, y] = [valueOf(a, key), valueOf(b, key)];
		if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
		return descending ? compareValues(y, x) : compareValues(x, y);
	};
	const first = by(sort.key, sort.descending);
	const energy = by('energy', false);
	const name = by('name', false);
	return (a, b) => first(a, b) || (sort.key === 'name' ? 0 : energy(a, b)) || name(a, b);
}

/** A section's rows in order; cards missing from the catalog come last. */
export function sortSlots(slots: DeckSlot[], bySlug: ReadonlyMap<string, GridEntry>, sort: CardSort): DeckSlot[] {
	const compare = compareCards(sort);
	return slots.slice().sort((a, b) => {
		const [x, y] = [bySlug.get(a.card), bySlug.get(b.card)];
		return x && y ? compare(x, y) : Number(!x) - Number(!y) || a.card.localeCompare(b.card);
	});
}

const isSort = (value: unknown): value is CardSort => typeof value === 'object' && value !== null && 'key' in value && typeof value.key === 'string' && Object.hasOwn(SORT_LABELS, value.key);

export const cardSort = viewPreference<CardSort>('alakazam-card-sort', { key: 'name', descending: false }, isSort);
