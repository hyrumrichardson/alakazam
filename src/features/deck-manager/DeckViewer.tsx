// The deck as one sheet (deck-manager spec): the composition ledger pinned at
// the top (a tab per section, the champion and the stats, with counts and
// targets; pressing one scrolls to its place), then two groups and the stats. "General info" is a dropdown (open by default): one Legend section
// with the Legend, the Champion and the two rune cards as a row of equal cards
// and the rune slider under the runes, then the battlefields; rolled up it is a
// Legend preview, the slider and the battlefield count. "Main deck" holds the deck cards and the side deck. The
// pieces live in ./viewer; this composes them.
import { useMemo, useRef, useState, type ReactNode, type DragEvent } from 'react';
import { flushSync } from 'react-dom';
import { sectionTarget, sectionTotal, type Deck, type SectionKey } from '../../domain/deck.ts';
import { deckStats } from '../../domain/deck-stats.ts';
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
import { oneDecimal, StatsSection } from './viewer/StatsSection.tsx';
import { TableSummary } from './viewer/TableSummary.tsx';
import type { DeckTab, ViewerActions } from './viewer/viewer-actions.ts';

export { useLegality } from './viewer/LegalityChecklist.tsx';
export type { DeckTab, ViewerActions } from './viewer/viewer-actions.ts';

/** The tabs, in the order their places have on the sheet. */
const TABS: readonly DeckTab[] = ['legend', 'champion', 'rune', 'battlefields', 'main', 'side', 'stats'];
const LEDGER_NAME: Record<DeckTab, string> = { legend: 'Legend', champion: 'Champion', battlefields: 'Battlefields', main: 'Main', rune: 'Runes', side: 'Side', stats: 'Stats' };
/** Seven labels across a phone leave ~45px each; the long ones get a shorter name. */
const LEDGER_SHORT: Record<DeckTab, string> = { ...LEDGER_NAME, champion: 'Champ', battlefields: 'Fields' };

export interface DeckViewerProps {
	deck: Deck;
	shared: boolean;
	idx: DeckRuleIndexes;
	bySlug: Map<string, GridEntry>;
	domains: DomainInfo[];
	active: DeckTab;
	championPicking: boolean;
	/** The slug being dragged from the browser, if any. */
	dragging: string | null;
	actions: ViewerActions;
}

/** The sections the General info group holds; the others always show. */
const TABLE_SECTIONS: readonly DeckTab[] = ['legend', 'champion', 'battlefields', 'rune'];
const TABLE_ID = 'sheet-general';

/** Where a tab leads: the element that takes the focus. The Legend, champion and
 *  runes share a row, so each is found by its own part of it. */
const PLACE: Record<DeckTab, string> = {
	legend: '[data-section="legend"] [data-focus-section]',
	champion: '[data-champion-zone]',
	rune: '.rune-bay',
	battlefields: '[data-section="battlefields"] [data-focus-section]',
	main: '[data-section="main"] [data-focus-section]',
	side: '[data-section="side"] [data-focus-section]',
	stats: '[data-section="stats"]',
};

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

/** A tab's figure: a count against its target, or the stats' headline. */
function ledgerCount(deck: Deck, tab: DeckTab, averageEnergy: number | null): { count: string | number; target: string } {
	if (tab === 'stats') return { count: oneDecimal(averageEnergy), target: '\u00a0avg' };
	if (tab === 'champion') return { count: deck.champion ? 1 : 0, target: '/1' };
	const { exact, cap } = sectionTarget(tab);
	return { count: sectionTotal(deck[tab]), target: `/${exact ?? `≤ ${cap}`}` };
}

function Ledger({ deck, active, averageEnergy, onFocus }: { deck: Deck; active: DeckTab; averageEnergy: number | null; onFocus(tab: DeckTab): void }) {
	return (
		<div id="deck-ledger" className="sheet-ledger" role="group" aria-label="Deck sections">
			{TABS.map((key) => {
				const { count, target } = ledgerCount(deck, key, averageEnergy);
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
							<span data-count={key}>{count}</span>
							<span className="ledger-target">{target}</span>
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
	const stats = useMemo(() => deckStats(deck, bySlug, idx), [deck, bySlug, idx]);
	const sheet = useRef<HTMLDivElement>(null);
	const [tableOpen, setTableOpen] = useState(true);
	// Focusing a section that is folded away (a ledger tab, the browser's
	// pills) opens the table first; adjusting state while rendering is the
	// supported way to follow a prop.
	const [seenActive, setSeenActive] = useState(active);
	if (seenActive !== active) {
		setSeenActive(active);
		if (TABLE_SECTIONS.includes(active)) setTableOpen(true);
	}
	/** A tab was pressed: its place is marked, scrolled to and given the focus. */
	const goTo = (tab: DeckTab) => {
		// a folded General info has to be open before its places can be found
		flushSync(() => {
			if (TABLE_SECTIONS.includes(tab)) setTableOpen(true);
			actions.focusSection(tab);
		});
		const place = sheet.current?.querySelector<HTMLElement>(PLACE[tab]);
		place?.focus({ preventScroll: true });
		// the first section of a group brings the group's heading along
		const head = tab === 'battlefields' || tab === 'side' || tab === 'stats' ? '.sheet-section' : '.sheet-group';
		place?.closest(head)?.scrollIntoView({ block: 'start' });
	};
	const section = (key: SectionKey, extra?: (runeRows: ReactNode) => ReactNode) => (
		<DeckSection
			key={key}
			section={key}
			deck={deck}
			idx={idx}
			bySlug={bySlug}
			shared={shared}
			active={key === active || (key === 'legend' && (active === 'rune' || active === 'champion'))}
			championPicking={championPicking}
			championActive={active === 'champion'}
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
			<div ref={sheet} className="sheet scroll-column min-h-0 flex-1 overflow-y-auto overscroll-contain" onDragStart={onDragStart} onDragEnd={actions.dragEnd}>
				<Ledger deck={deck} active={active} averageEnergy={stats.averageEnergy} onFocus={goTo} />
				<div className="sheet-sections">
					<div role="group" aria-label="General info" className="sheet-group">
						<GeneralToggle open={tableOpen} onToggle={() => setTableOpen((v) => !v)} />
						{tableOpen ? (
							<div id={TABLE_ID} className="sheet-table">
								{section('legend', (runeRows) => (
									<div role="group" aria-label="Runes" tabIndex={-1} className="rune-bay power-host">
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
					<StatsSection stats={stats} active={active === 'stats'} domains={domains} />
				</div>
			</div>
		</Frame>
	);
}
