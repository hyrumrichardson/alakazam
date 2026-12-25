// The places a dragged card can go, over the foot of the window while it is
// dragged (deck-manager spec, "Dragging a card offers its places").
import { useState } from 'react';
import type { Deck } from '../../domain/deck.ts';
import { DROP_LABELS, dropZones, isRemoval, type DropSource, type DropTarget } from '../../domain/deck-drop.ts';
import type { DeckRuleIndexes } from '../../domain/deck-rules.ts';

interface DropOverlayProps {
	deck: Deck;
	idx: DeckRuleIndexes;
	slug: string;
	/** Where in the deck the card is dragged from; null from the card browser. */
	from: DropSource | null;
	onDrop(target: DropTarget): void;
}

export function DropOverlay({ deck, idx, slug, from, onDrop }: DropOverlayProps) {
	const [over, setOver] = useState<DropTarget | null>(null);
	const zones = dropZones(deck, idx, slug, from);
	if (zones.length === 0) return null;
	return (
		<div id="drop-overlay" role="group" aria-label={from ? 'Move card to' : 'Add card to'} className="drop-overlay">
			{zones.map(({ target, count, refusal }) => (
				<div
					key={target}
					data-drop={target}
					data-over={over === target}
					data-refused={Boolean(refusal)}
					data-remove={isRemoval(target)}
					className="drop-zone"
					onDragEnter={() => setOver(refusal ? null : target)}
					onDragOver={(event) => {
						if (!refusal) event.preventDefault(); // else the pointer shows "not allowed"
					}}
					onDragLeave={() => setOver((current) => (current === target ? null : current))}
					onDrop={(event) => {
						event.preventDefault();
						onDrop(target);
					}}
				>
					<span className="drop-zone-name">{DROP_LABELS[target]}</span>
					<span className="text-xs text-slate-400 tnum">{refusal || count}</span>
				</div>
			))}
		</div>
	);
}
