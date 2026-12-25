// React side of domain/card-scale.ts. The build render and the hydration pass
// use the default size.
import { useSyncExternalStore } from 'react';
import { cardScale, LARGE_SCALE } from '../../domain/card-scale.ts';
import type { CardArea } from '../../domain/view-preference.ts';

export function useCardScale(area: CardArea): number {
	return useSyncExternalStore(cardScale.subscribe, () => cardScale.get(area), () => 1);
}

/** Whether faces are drawn large enough to need the full image. A face that
 *  asks only this re-renders when the answer changes, not on every step. */
export function useLargeCards(area: CardArea): boolean {
	return useSyncExternalStore(cardScale.subscribe, () => cardScale.get(area) >= LARGE_SCALE, () => false);
}
