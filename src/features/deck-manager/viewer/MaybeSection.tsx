// The Maybeboard: cards kept beside the deck while deciding. They count toward
// nothing (size, legality, card totals), so it is not one of the deck's sections.
import { sectionTotal, type Deck } from '../../../domain/deck.ts';
import type { DeckRuleIndexes } from '../../../domain/deck-rules.ts';
import { sortSlots, type CardSort } from '../../../domain/card-sort.ts';
import type { GridEntry } from '../../../domain/grid-item.ts';
import { SectionRow } from './SectionRow.tsx';

export interface MaybeSectionProps {
	deck: Deck;
	idx: DeckRuleIndexes;
	bySlug: Map<string, GridEntry>;
	shared: boolean;
	address: string;
	/** The grid columns of the deck's card size. */
	columns: string;
	sort: CardSort;
	onChangeQty(slug: string, delta: number): void;
}

export function MaybeSection({ deck, idx, bySlug, shared, address, columns, sort, onChangeQty }: MaybeSectionProps) {
	const slots = sortSlots(deck.maybe ?? [], bySlug, sort);
	if (shared && slots.length === 0) return null;
	return (
		<section data-section="maybe" aria-label="Maybeboard" className="sheet-section">
			<div className="sheet-head cursor-default">
				<span className="section-name">Maybeboard</span>
				<span className="section-count" data-count="maybe">
					{sectionTotal(slots)}
				</span>
			</div>
			<div className="section-body">
				<ul data-rows="maybe" className="grid gap-1.5" style={{ gridTemplateColumns: columns }}>
					{slots.length ? (
						slots.map((slot) => (
							<SectionRow
								key={slot.card}
								section="maybe"
								slug={slot.card}
								qty={slot.qty}
								name={idx.names[slot.card] ?? bySlug.get(slot.card)?.name ?? slot.card}
								art={bySlug.get(slot.card)?.art}
								shared={shared}
								address={address}
								onChangeQty={(delta) => onChangeQty(slot.card, delta)}
								onRemove={() => onChangeQty(slot.card, -slot.qty)}
							/>
						))
					) : (
						<li className="section-empty col-span-full w-full">Drag cards here to decide later. They do not count toward the deck.</li>
					)}
				</ul>
			</div>
		</section>
	);
}
