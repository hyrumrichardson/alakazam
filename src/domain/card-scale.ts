// How large card faces are drawn, per place they are listed: a factor on that
// place's own default size.
import { viewPreference } from './view-preference.ts';

export const MIN_SCALE = 0.7;
export const MAX_SCALE = 2.5;
/** From here faces outgrow the usual image, so the largest one is asked for. */
export const LARGE_SCALE = 1.5;

/** The scale at which a row of `width` px holds this many columns: a little
 *  under the largest that does, so a slightly narrower list keeps its count. */
export function scaleForColumns(columns: number, width: number, gap: number, base: number): number {
	if (columns < 1) return MAX_SCALE;
	return ((width + gap) / (columns + 0.25) - gap) / base;
}

export const cardScale = viewPreference('alakazam-card-size', 1, (value): value is number => typeof value === 'number' && value >= MIN_SCALE && value <= MAX_SCALE);
