// The deck in numbers, closing the sheet (deck-manager spec): headline figures,
// the Energy curve and the card types (one color key for both), and what each
// color asks of the runes. The arithmetic is in domain/deck-stats.ts.
import { EARLY_ENERGY, OPENING_HAND, STAT_TYPES, type ColorRow, type CurveColumn, type DeckStats, type StatType, type TypeCounts } from '../../../domain/deck-stats.ts';
import { DomainEmblem } from '../../../ui/atoms/DomainEmblem.tsx';
import type { DomainInfo } from './RuneSlider.tsx';

const TYPE_LABEL: Record<StatType, string> = { unit: 'Units', spell: 'Spells', gear: 'Gear' };

export const oneDecimal = (value: number | null) => (value == null ? '–' : value.toFixed(1));
const percent = (share: number) => `${Math.round(share * 100)}%`;
const cardsText = (n: number) => `${n} ${n === 1 ? 'card' : 'cards'}`;
const typeText = (types: TypeCounts) => STAT_TYPES.filter((t) => types[t] > 0).map((t) => `${TYPE_LABEL[t]} ${types[t]}`);

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
	return (
		<div className="stat-tile">
			<dt className="stat-label">{label}</dt>
			<dd>
				<span className="stat-value">{value}</span>
				<span className="stat-note">{note}</span>
			</dd>
		</div>
	);
}

function EnergyCurve({ curve }: { curve: CurveColumn[] }) {
	const most = Math.max(1, ...curve.map((c) => c.total));
	return (
		<ul className="curve" aria-label="Cards by Energy cost">
			{curve.map(({ label, total, types }) => (
				<li key={label} data-energy={label} className="curve-column">
					<span className="sr-only">{`${label} Energy: ${[cardsText(total), ...typeText(types)].join(', ')}`}</span>
					<span aria-hidden="true" className="curve-plot">
						<span className="curve-total">{total || ''}</span>
						<span className="curve-bar" style={{ height: `${(total / most) * 100}%` }}>
							{STAT_TYPES.toReversed().map((type) => types[type] > 0 && <span key={type} data-type={type} className="type-fill" style={{ flexGrow: types[type] }} />)}
						</span>
					</span>
					<span aria-hidden="true" className="curve-label">
						{label}
					</span>
					{total > 0 && (
						<span aria-hidden="true" className="curve-tip">
							{typeText(types).map((line) => (
								<span key={line}>{line}</span>
							))}
						</span>
					)}
				</li>
			))}
		</ul>
	);
}

/** A point on the pie's rim, `turn` (0 to 1) clockwise from the top. */
const rim = (turn: number) => `${50 + 48 * Math.sin(turn * 2 * Math.PI)} ${50 - 48 * Math.cos(turn * 2 * Math.PI)}`;

function TypePie({ types, cards }: { types: TypeCounts; cards: number }) {
	const slices = STAT_TYPES.filter((t) => types[t] > 0).map((type, i, shown) => {
		const start = shown.slice(0, i).reduce((sum, t) => sum + types[t], 0) / cards;
		return { type, start, share: types[type] / cards };
	});
	return (
		<div className="type-pie">
			<svg viewBox="0 0 100 100" aria-hidden="true">
				{slices.map(({ type, start, share }) => (
					<path
						key={type}
						data-type={type}
						className="type-slice"
						// one type alone is the whole disc, which a single arc cannot draw
						d={share === 1 ? 'M50 2a48 48 0 1 1 0 96a48 48 0 1 1 0-96Z' : `M50 50L${rim(start)}A48 48 0 ${share > 0.5 ? 1 : 0} 1 ${rim(start + share)}Z`}
					>
						<title>{`${TYPE_LABEL[type]}: ${cardsText(types[type])}, ${percent(share)}`}</title>
					</path>
				))}
			</svg>
			<ul className="type-key" aria-label="Cards by type">
				{STAT_TYPES.map((type) => (
					<li key={type} data-type-count={type}>
						<span data-type={type} className="type-fill type-swatch" />
						<span className="flex-1">{TYPE_LABEL[type]}</span>{' '}
						<span className="font-semibold text-slate-100">{types[type]}</span>{' '}
						<span className="w-9 text-right text-slate-400">{percent(types[type] / cards)}</span>
					</li>
				))}
			</ul>
		</div>
	);
}

function ColorTable({ rows, domains }: { rows: ColorRow[]; domains: DomainInfo[] }) {
	const label = (slug: string) => domains.find((d) => d.slug === slug)?.label ?? slug;
	return (
		<table className="color-table">
			<thead>
				<tr>
					<th scope="col">Color</th>
					<th scope="col">Cards</th>
					<th scope="col">Power cost</th>
					<th scope="col">Runes</th>
				</tr>
			</thead>
			<tbody>
				{rows.map(({ colors, cards, power, runes }) => (
					<tr key={colors.join()} data-color={colors.join()}>
						<th scope="row">
							<span className="flex items-center gap-1.5">
								{colors.map((slug) => {
									const icon = domains.find((d) => d.slug === slug)?.icon;
									return icon && <DomainEmblem key={slug} src={icon} label={label(slug)} size={18} decorative />;
								})}
								{colors.length ? colors.map(label).join(' or ') : 'No color'}
							</span>
						</th>
						<td>{cards}</td>
						<td>{power}</td>
						<td>{runes ?? '–'}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function StatsSection({ stats, active, domains }: { stats: DeckStats; active: boolean; domains: DomainInfo[] }) {
	return (
		<section data-section="stats" data-active={String(active)} aria-label="Stats" tabIndex={-1} className="sheet-section">
			<div className="sheet-head cursor-default">
				<h2 className="group-heading">
					<span className="section-name">Stats</span>
				</h2>
				<span className="section-count">Main deck and champion</span>
			</div>
			<div className="section-body">
				{stats.cards === 0 ? (
					<p className="section-empty">Add cards to the main deck to see its Energy curve, card types and colors.</p>
				) : (
					<div className="stats">
						<dl className="stat-tiles">
							<Tile label="Average Energy" value={oneDecimal(stats.averageEnergy)} note={`over ${cardsText(stats.cards)}`} />
							<Tile label="Average Might" value={oneDecimal(stats.averageMight)} note="per unit" />
							<Tile label="Power cost" value={String(stats.power)} note="all cards together" />
							<Tile label="Early play" value={stats.earlyPlay == null ? '–' : percent(stats.earlyPlay)} note={`first ${OPENING_HAND} cards hold one of ${EARLY_ENERGY} Energy or less`} />
						</dl>
						<div className="stat-charts">
							<div>
								<h3 className="stat-title">Energy curve</h3>
								<EnergyCurve curve={stats.curve} />
							</div>
							<div>
								<h3 className="stat-title">Card types</h3>
								<TypePie types={stats.types} cards={stats.cards} />
							</div>
						</div>
						<div>
							<h3 className="stat-title">Colors and runes</h3>
							<ColorTable rows={stats.colors} domains={domains} />
						</div>
					</div>
				)}
			</div>
		</section>
	);
}
