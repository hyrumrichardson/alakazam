// The deck as one sheet (deck-manager spec): the composition ledger pinned at
// the top (five sections, counts and targets, the focused one marked), then two
// groups. "General info" is a dropdown (open by default): one Legend section
// with the Legend, the Champion and the two rune cards as a row of equal cards
// and the rune slider under the runes, then the battlefields; rolled up it is a
// Legend preview, the slider and the battlefield count. "Main deck" holds the deck cards and the side deck. The
// pieces live in ./viewer; this composes them.
import { useState, type ReactNode, type DragEvent } from 'react';
import { SECTION_KEYS, sectionTarget, sectionTotal, type Deck, type SectionKey } from '../../domain/deck.ts';
import type { DropSource } from '../../domain/deck-drop.ts';
import type { DeckRuleIndexes } from '../../domain/deck-rules.ts';
import type { GridEntry } from '../../domain/grid-item.ts';
import { useCurrentAddress } from '../../ui/hooks/useCurrentAddress.ts';
import { useCardScale } from '../../ui/hooks/useCardScale.ts';
import { useCardSort } from '../../ui/hooks/useCardSort.ts';
import { CardSortControl } from '../../ui/molecules/CardSortControl.tsx';
import { CardSizeButtons } from '../../ui/molecules/CardSizeButtons.tsx';
import { Frame } from '../../ui/organisms/Frame.tsx';
import { PowerNote } from './viewer/PowerNote.tsx';
import { MaybeSection } from './viewer/MaybeSection.tsx';
import { DeckSection } from './viewer/DeckSection.tsx';
import { RuneSlider, type DomainInfo } from './viewer/RuneSlider.tsx';
import { TableSummary } from './viewer/TableSummary.tsx';
import type { ViewerActions } from './viewer/viewer-actions.ts';

export { useLegality } from './viewer/LegalityChecklist.tsx';
export type { ViewerActions } from './viewer/viewer-actions.ts';

const LEDGER_NAME: Record<SectionKey, string> = { legend: 'Legend', battlefields: 'Battlefields', main: 'Main', rune: 'Runes', side: 'Side' };
/** Five labels across a 320px phone leave ~45px each; the long one gets a shorter name. */
const LEDGER_SHORT: Record<SectionKey, string> = { ...LEDGER_NAME, battlefields: 'Fields' };

export interface DeckViewerProps {
	deck: Deck;
	shared: boolean;
	idx: DeckRuleIndexes;
	bySlug: Map<string, GridEntry>;
	domains: DomainInfo[];
	active: SectionKey;
	championPicking: boolean;
	/** The slug being dragged from the browser, if any. */
	dragging: string | null;
	actions: ViewerActions;
}

/** The sections the General info group holds; the others always show. */
const TABLE_SECTIONS: readonly SectionKey[] = ['legend', 'battlefields', 'rune'];
const TABLE_ID = 'sheet-general';

function GeneralToggle({ open, onToggle }: { open: boolean; onToggle(): void }) {
	return (
		<h2 className="group-heading">
			<button type="button" className="table-toggle" aria-expanded={open} aria-controls={open ? TABLE_ID : `${TABLE_ID}-summary`} onClick={onToggle}>
				<svg className="table-toggle-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
					<path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
				</svg>
				<span className="section-name">General info</span>
				<span className="section-count">Legend, runes, battlefields</span>
			</button>
		</h2>
	);
}

function Ledger({ deck, active, onFocus }: { deck: Deck; active: SectionKey; onFocus(section: SectionKey): void }) {
	return (
		<div id="deck-ledger" className="sheet-ledger" role="group" aria-label="Deck sections">
			{SECTION_KEYS.map((key) => {
				const { exact, cap } = sectionTarget(key);
				const on = key === active;
				return (
					<button
						key={key}
						type="button"
						className="ledger-cell"
						data-ledger-section={key}
						data-focus-section={key}
						data-active={String(on)}
						aria-pressed={on}
						onClick={() => onFocus(key)}
					>
						<span className="ledger-name">
							<span className="ledger-name-full">{LEDGER_NAME[key]}</span>
							<span className="ledger-name-short">{LEDGER_SHORT[key]}</span>
						</span>
						<span className="ledger-count tnum">
							<span data-count={key}>{sectionTotal(deck[key])}</span>
							<span className="ledger-target">/{exact ?? `≤ ${cap}`}</span>
						</span>
					</button>
				);
			})}
		</div>
	);
}

/** The deck's faces at the normal size, and the narrowest their counter fits on (rem). */
const FACE = 6.5;
const NARROWEST_FACE = 5.75;
const DECK_LISTS = ['main', 'side', 'maybe'].map((rows) => `#deck-viewer ul[data-rows="${rows}"]`).join(', ');

export function DeckViewer({ deck, shared, idx, bySlug, domains, active, championPicking, dragging, actions }: DeckViewerProps) {
	const address = useCurrentAddress();
	const columns = `repeat(auto-fill, minmax(min(100%, ${Math.max(NARROWEST_FACE, FACE * useCardScale('deck'))}rem), 1fr))`;
	const sort = useCardSort('deck');
	const [tableOpen, setTableOpen] = useState(true);
	// Focusing a section that is folded away (a ledger tab, the browser's
	// pills) opens the table first; adjusting state while rendering is the
	// supported way to follow a prop.
	const [seenActive, setSeenActive] = useState(active);
	if (seenActive !== active) {
		setSeenActive(active);
		if (TABLE_SECTIONS.includes(active)) setTableOpen(true);
	}
	const focusSection = (key: SectionKey) => {
		if (TABLE_SECTIONS.includes(key)) setTableOpen(true);
		actions.focusSection(key);
	};
	const section = (key: SectionKey, extra?: (runeRows: ReactNode) => ReactNode) => (
		<DeckSection
			key={key}
			section={key}
			deck={deck}
			idx={idx}
			bySlug={bySlug}
			shared={shared}
			active={key === active || (key === 'legend' && active === 'rune')}
			championPicking={championPicking}
			dragging={dragging}
			address={address}
			columns={columns}
			sort={sort}
			actions={actions}
			extra={extra}
		/>
	);
	/** Any card in a section can be dragged to another place; runes only follow their slider. */
	const onDragStart = (event: DragEvent<HTMLElement>) => {
		const row = (event.target as HTMLElement).closest<HTMLElement>('[data-slug][draggable="true"]');
		const from = row?.closest<HTMLElement>('[data-rows]')?.dataset.rows as DropSource | undefined;
		if (!row?.dataset.slug || !from) return;
		event.dataTransfer.setData('text/plain', row.dataset.slug);
		actions.dragStart(row.dataset.slug, from);
	};
	return (
		<Frame tone="lit" className="deck-frame min-h-0 flex flex-1 flex-col">
			<div className="sheet scroll-column min-h-0 flex-1 overflow-y-auto overscroll-contain" onDragStart={onDragStart} onDragEnd={actions.dragEnd}>
				<Ledger deck={deck} active={active} onFocus={focusSection} />
				<div className="sheet-sections">
					<div role="group" aria-label="General info" className="sheet-group">
						<GeneralToggle open={tableOpen} onToggle={() => setTableOpen((v) => !v)} />
						{tableOpen ? (
							<div id={TABLE_ID} className="sheet-table">
								{section('legend', (runeRows) => (
									<div className="rune-bay power-host">
										<span className="rune-cap">
											<span>Runes</span>
											<span className="tnum">
												{sectionTotal(deck.rune)} / {sectionTarget('rune').exact}
											</span>
										</span>
										<ul data-rows="rune" className="rune-faces">
											{runeRows}
										</ul>
										<RuneSlider deck={deck} idx={idx} shared={shared} domains={domains} onSet={actions.setRuneRatio} />
										<PowerNote deck={deck} bySlug={bySlug} domains={domains} />
									</div>
								))}
								{section('battlefields')}
							</div>
						) : (
							<TableSummary id={`${TABLE_ID}-summary`} deck={deck} shared={shared} idx={idx} bySlug={bySlug} domains={domains} address={address} actions={actions} />
						)}
					</div>
					<div role="group" aria-labelledby="sheet-main-title" className="sheet-group">
						<div className="group-title justify-between gap-3">
							<h2 id="sheet-main-title" className="group-heading">
								Main deck
							</h2>
							<div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 font-sans font-normal">
								<CardSortControl area="deck" />
								<CardSizeButtons area="deck" list={DECK_LISTS} base={FACE} min={NARROWEST_FACE / FACE} />
							</div>
						</div>
						{section('main')}
						{section('side')}
						<MaybeSection deck={deck} idx={idx} bySlug={bySlug} shared={shared} address={address} columns={columns} sort={sort} onChangeQty={actions.changeMaybe} />
					</div>
				</div>
			</div>
		</Frame>
	);
}
