// Where a dragged card can be dropped (deck-manager spec, "Dragging a card
// offers its places"): the zones the drag overlay shows for a card, and what a
// drop on one does. A drag from the card browser adds a copy; one from the
// deck moves a copy. Pure, like deck-editing.ts, whose rules it applies.
import { qtyOf, sectionTarget, sectionTotal, setQty, slotsOf, type Deck, type DeckArea, type SectionKey } from './deck.ts';
import { canAdd, fitsChampionZone, naturalSection, placeChampion, type Verdict } from './deck-editing.ts';
import type { DeckRuleIndexes } from './deck-rules.ts';

/** Where in a deck a card is dragged from. */
export type DropSource = DeckArea | 'champion';

export type DropTarget = DeckArea | 'champion' | 'remove-one' | 'remove-all';

export const DROP_LABELS: Record<DropTarget, string> = {
	legend: 'Legend',
	champion: 'Chosen champion',
	battlefields: 'Battlefield',
	main: 'Mainboard',
	rune: 'Runes',
	side: 'Sideboard',
	maybe: 'Maybeboard',
	'remove-one': 'Remove 1',
	'remove-all': 'Remove all',
};

export function isRemoval(target: DropTarget): target is 'remove-one' | 'remove-all' {
	return target === 'remove-one' || target === 'remove-all';
}

export interface DropZone {
	target: DropTarget;
	/** Copies there now, against the section's size ("38 / 40"). */
	count: string;
	/** Why a drop would be refused, or ''. */
	refusal: string;
}

export function withArea(deck: Deck, area: DeckArea, slug: string, qty: number): Deck {
	return { ...deck, [area]: setQty(slotsOf(deck, area), slug, qty) };
}

function heldIn(deck: Deck, slug: string, from: DropSource | null): number {
	if (!from) return 0;
	if (from === 'champion') return deck.champion === slug ? 1 : 0;
	return qtyOf(slotsOf(deck, from), slug);
}

function takeOut(deck: Deck, slug: string, from: DropSource | null, copies: number): Deck {
	const held = heldIn(deck, slug, from);
	if (!from || held === 0) return deck;
	if (from !== 'champion') return withArea(deck, from, slug, held - copies);
	const { champion: _out, ...rest } = deck;
	return rest;
}

/** What dropping a card on a target does: the new deck, or why not. */
export function dropCard(deck: Deck, idx: DeckRuleIndexes, target: DropTarget, slug: string, from: DropSource | null = null): { deck: Deck; verdict: Verdict } {
	const ok = (next: Deck) => ({ deck: next, verdict: { ok: true, why: '' } });
	if (from === target) return ok(deck);
	// a moved copy leaves first, so it never counts against its own limit
	const rest = takeOut(deck, slug, from, 1);

	if (isRemoval(target)) return ok(target === 'remove-all' ? takeOut(deck, slug, from, heldIn(deck, slug, from)) : rest);
	if (target === 'champion') {
		const placed = placeChampion(rest, idx, slug);
		return placed.verdict.ok ? placed : { deck, verdict: placed.verdict };
	}
	if (target === 'maybe') return ok(withArea(rest, 'maybe', slug, qtyOf(slotsOf(rest, 'maybe'), slug) + 1));
	// as a click does, another Legend replaces the placed one
	const room = target === 'legend' && rest.legend[0]?.card !== slug ? { ...rest, legend: [] } : rest;
	const verdict = canAdd(room, idx, target, slug);
	return verdict.ok ? ok(withArea(room, target, slug, qtyOf(room[target], slug) + 1)) : { deck, verdict };
}

function countOf(deck: Deck, target: Exclude<DropTarget, 'remove-one' | 'remove-all'>): string {
	if (target === 'champion') return deck.champion ? 'Replaces the current one' : 'Not chosen yet';
	const total = sectionTotal(slotsOf(deck, target));
	if (target === 'maybe') return `${total} ${total === 1 ? 'card' : 'cards'}`;
	const { exact, cap } = sectionTarget(target);
	return `${total} / ${exact ?? cap}`;
}

/** The zones for a card, in the order they show; none for a card no deck holds. */
export function dropZones(deck: Deck, idx: DeckRuleIndexes, slug: string, from: DropSource | null = null): DropZone[] {
	const natural: SectionKey | null = naturalSection(idx, slug);
	if (!natural) return [];
	const targets: DropTarget[] = natural === 'main' ? ['main', 'side', 'maybe'] : natural === 'rune' ? ['rune'] : [natural, 'maybe'];
	if (fitsChampionZone(deck, idx, slug) && deck.champion !== slug) targets.unshift('champion');
	// a card dragged out of the deck can also just leave it; one copy needs one zone
	const held = heldIn(deck, slug, from);
	if (held > 0) targets.push('remove-one');
	if (held > 1) targets.push('remove-all');
	return targets
		.filter((target) => target !== from)
		.map((target) => ({
			target,
			count: isRemoval(target) ? `${target === 'remove-one' ? 1 : held} of ${held}` : countOf(deck, target),
			refusal: dropCard(deck, idx, target, slug, from).verdict.why,
		}));
}
