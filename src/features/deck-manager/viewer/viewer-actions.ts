// What the deck viewer can ask of the deck manager. The viewer renders the
// deck and reports intent; the manager applies it through the deck store and
// shows any refusal.
import type { SectionKey } from '../../../domain/deck.ts';
import type { DropSource } from '../../../domain/deck-drop.ts';

/** What a tab at the top of the deck leads to: a section, the chosen champion or the stats. */
export type DeckTab = SectionKey | 'champion' | 'stats';

export interface ViewerActions {
	changeQty(section: SectionKey, slug: string, delta: number, from: HTMLElement): void;
	removeRow(section: SectionKey, slug: string): void;
	removeChampion(): void;
	changeMaybe(slug: string, delta: number): void;
	/** A card of the deck is being dragged. */
	dragStart(slug: string, from: DropSource): void;
	dragEnd(): void;
	/** A dragged card was dropped on a section. */
	dropOn(section: SectionKey, slug: string): void;
	/** A dragged card was dropped on the champion zone (`zone` is that zone). */
	dropChampion(slug: string, zone: HTMLElement): void;
	toggleChampionPicking(): void;
	setRuneRatio(domain: string, target: number): void;
	focusSection(tab: DeckTab): void;
}
