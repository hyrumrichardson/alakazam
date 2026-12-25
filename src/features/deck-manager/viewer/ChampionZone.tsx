// The champion zone beside the Legend (deck-manager spec): the chosen champion
// as one card of its own, apart from the main deck, and a drop target that takes a
// champion unit carrying the Legend's tag (dropping another one replaces the
// pick). While empty, the slot itself is the button that starts picking (the
// browser then places the next matching click).
import { useState, type DragEvent } from 'react';
import type { Deck } from '../../../domain/deck.ts';
import { fitsChampionZone, isChampionUnit } from '../../../domain/deck-editing.ts';
import type { DeckRuleIndexes } from '../../../domain/deck-rules.ts';
import type { GridArt } from '../../../domain/grid-item.ts';
import { FaceArt, ICON_TRASH } from '../faces.tsx';

export interface ChampionZoneProps {
	deck: Deck;
	idx: DeckRuleIndexes;
	/** Art of the picked champion, if there is one. */
	art: GridArt | null | undefined;
	shared: boolean;
	picking: boolean;
	/** The Champion tab is the focused one. */
	active: boolean;
	/** The slug being dragged from the browser, if any. */
	dragging: string | null;
	onRemove(): void;
	/** A card was dropped here; `zone` is this zone, for a refusal flash. */
	onDrop(slug: string, zone: HTMLElement): void;
	onTogglePicking(): void;
}

export function ChampionZone({ deck, idx, art, shared, picking, active, dragging, onRemove, onDrop, onTogglePicking }: ChampionZoneProps) {
	const [accept, setAccept] = useState(false);
	const slug = deck.champion ?? '';
	const placed = Boolean(slug) && fitsChampionZone(deck, idx, slug);
	const name = idx.names[slug] ?? slug;

	function onDragOver(event: DragEvent) {
		if (!dragging || shared || !fitsChampionZone(deck, idx, dragging)) return;
		event.stopPropagation();
		setAccept(true);
		event.preventDefault();
	}

	function onDropHere(event: DragEvent) {
		if (!dragging || shared) return;
		if (fitsChampionZone(deck, idx, dragging) || isChampionUnit(idx, dragging)) {
			event.preventDefault();
			event.stopPropagation();
			setAccept(false);
			onDrop(dragging, event.currentTarget as HTMLElement);
		}
	}

	return (
		<div
			data-champion-zone=""
			data-active={String(active)}
			role="group"
			aria-label="Champion"
			tabIndex={-1}
			className={accept ? 'min-w-0 drag-accept' : 'min-w-0'}
			onDragOver={onDragOver}
			onDragLeave={(event) => {
				if (event.target === event.currentTarget) setAccept(false);
			}}
			onDrop={onDropHere}
		>
			<div className="flex items-baseline justify-between gap-2 px-0.5">
				<span className="text-[10px] font-semibold tracking-[0.08em] uppercase text-slate-500 [[data-active=true]>div>&]:text-amber-300">Champion</span>
				<span data-champion-count="" className="text-[10px] text-slate-400 tnum" aria-live="polite">
					{placed ? 1 : 0} / 1
				</span>
			</div>
			<div data-champion-face="" data-rows="champion" className="mt-1.5">
				{placed ? (
					<div data-slug={slug} draggable={!shared} className="face relative aspect-[5/7] w-full">
						<a href={`/cards/${slug}`} aria-label={name} className="absolute inset-0">
							<FaceArt art={art} slug={slug} />
						</a>
						{!shared && (
							<div className="face-bar">
								<button type="button" data-section-row="champion" data-slug={slug} data-remove="" className="stepper" aria-label={`Remove ${name} from the deck`} onClick={onRemove}>
									{ICON_TRASH}
								</button>
							</div>
						)}
					</div>
				) : shared ? (
					<div className="card-corner flex aspect-[5/7] w-full items-center justify-center border border-dashed border-slate-800 bg-slate-900/40 px-2 text-center text-[10px] leading-tight text-slate-500">
						no champion picked
					</div>
				) : (
					<button
						type="button"
						data-champion-pick=""
						aria-pressed={picking}
						aria-label={picking ? 'Picking — click a champion' : 'Select champion'}
						className="champion-slot card-corner"
						onClick={onTogglePicking}
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
						</svg>
						<span className="text-[11px] font-semibold leading-tight">{picking ? 'Click a champion in the browser' : 'Select champion'}</span>
						<span className="text-[10px] leading-tight text-slate-500">{picking ? 'or click here to cancel' : "a unit of the Legend's tag"}</span>
					</button>
				)}
			</div>
		</div>
	);
}
