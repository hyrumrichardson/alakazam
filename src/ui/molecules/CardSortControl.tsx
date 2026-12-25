// The order of the cards in one place: what to sort by, and which way.
import { cardSort, SORT_LABELS, type SortKey } from '../../domain/card-sort.ts';
import type { CardArea } from '../../domain/view-preference.ts';
import { useCardSort } from '../hooks/useCardSort.ts';

export function CardSortControl({ area, onChange }: { area: CardArea; onChange?: () => void }) {
	const sort = useCardSort(area);
	const change = (next: Partial<typeof sort>) => {
		cardSort.set(area, { ...sort, ...next });
		onChange?.();
	};
	const direction = sort.descending ? 'Descending' : 'Ascending';
	return (
		<div className="flex shrink-0 items-center gap-1 text-xs text-slate-400">
			<label className="flex items-center gap-2">
				Sort
				<select
					className="h-6 cursor-pointer rounded-md border border-slate-700 bg-slate-900 px-1 text-slate-100"
					value={sort.key}
					onChange={(event) => change({ key: event.target.value as SortKey })}
				>
					{Object.entries(SORT_LABELS).map(([key, label]) => (
						<option key={key} value={key}>
							{label}
						</option>
					))}
				</select>
			</label>
			<button
				type="button"
				className="grid size-6 cursor-pointer place-items-center rounded-md hover:bg-slate-800 hover:text-slate-100"
				aria-label={`${direction}, reverse the order`}
				title={direction}
				onClick={() => change({ descending: !sort.descending })}
			>
				<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={sort.descending ? 'rotate-180' : undefined}>
					<path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
				</svg>
			</button>
		</div>
	);
}
