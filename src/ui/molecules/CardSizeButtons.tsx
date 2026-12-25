// The size of the card faces in one place. A press puts one card more or fewer
// in a row, measured from the list on screen, so a press shows (but for
// the last one before a limit, when no whole card fits in or out).
import { cardScale, MAX_SCALE, MIN_SCALE, scaleForColumns } from '../../domain/card-scale.ts';
import type { CardArea } from '../../domain/view-preference.ts';
import { useCardScale } from '../hooks/useCardScale.ts';

export interface CardSizeButtonsProps {
	area: CardArea;
	/** Selector of the grid whose columns are counted; the first match is used. */
	list: string;
	/** The narrowest face at the normal size, in rem, as the grid is given it. */
	base: number;
	/** The scale under which the grid stops shrinking. */
	min?: number;
}

/** The grid's columns and inner width, or null when it is not laid out. */
function measure(selector: string) {
	const list = document.querySelector(selector);
	if (!list) return null;
	const style = getComputedStyle(list);
	const tracks = style.gridTemplateColumns.split(' ').map(parseFloat);
	if (tracks.some((track) => !(track > 0))) return null;
	const gap = parseFloat(style.columnGap) || 0;
	return { columns: tracks.length, gap, width: tracks.reduce((sum, track) => sum + track + gap, -gap) };
}

export function CardSizeButtons({ area, list, base, min = MIN_SCALE }: CardSizeButtonsProps) {
	const scale = useCardScale(area);
	const step = (direction: -1 | 1) => {
		const grid = measure(list);
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		const next = grid ? scaleForColumns(grid.columns - direction, grid.width, grid.gap, base * rem) : scale * (direction > 0 ? 1.2 : 1 / 1.2);
		cardScale.set(area, Math.min(MAX_SCALE, Math.max(min, next)));
	};
	const button = 'grid size-6 cursor-pointer place-items-center rounded-md border border-slate-700 bg-slate-900 text-slate-100 hover:border-slate-500 disabled:cursor-default disabled:opacity-40';
	return (
		<div role="group" aria-label="Card size" className="flex shrink-0 items-center gap-1 text-xs text-slate-400">
			<span className="mr-1">Card size</span>
			<button type="button" className={button} aria-label="Smaller cards" title="Smaller cards" disabled={scale <= min} onClick={() => step(-1)}>
				<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
					<path d="M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
				</svg>
			</button>
			<button type="button" className={button} aria-label="Larger cards" title="Larger cards" disabled={scale >= MAX_SCALE} onClick={() => step(1)}>
				<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
					<path d="M2 6h8M6 2v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
				</svg>
			</button>
		</div>
	);
}
