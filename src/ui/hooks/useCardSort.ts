// React side of domain/card-sort.ts's remembered order.
import { useSyncExternalStore } from 'react';
import { cardSort, type CardSort } from '../../domain/card-sort.ts';
import type { CardArea } from '../../domain/view-preference.ts';

const BY_NAME: CardSort = { key: 'name', descending: false };

export function useCardSort(area: CardArea): CardSort {
	return useSyncExternalStore(cardSort.subscribe, () => cardSort.get(area), () => BY_NAME);
}
