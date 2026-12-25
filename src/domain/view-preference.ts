// A small display choice (card size, sort order) kept per place in one
// localStorage entry. A storage that throws just means the choice lasts for
// the page.

/** The places cards are listed: the catalog grid, the deck manager's card browser, and its deck. */
export type CardArea = 'catalog' | 'browser' | 'deck';

export interface ViewPreference<T> {
	/** The same value (by identity) until it is set, as useSyncExternalStore needs. */
	get(area: CardArea): T;
	set(area: CardArea, value: T): void;
	subscribe(listener: () => void): () => void;
}

export function viewPreference<T>(storageKey: string, fallback: T, isValid: (value: unknown) => value is T): ViewPreference<T> {
	const listeners = new Set<() => void>();
	let cache: Partial<Record<CardArea, unknown>> | null = null;

	function read(): Partial<Record<CardArea, unknown>> {
		if (cache) return cache;
		cache = {};
		try {
			const value: unknown = JSON.parse(globalThis.localStorage.getItem(storageKey) ?? '{}');
			if (value && typeof value === 'object') cache = value;
		} catch {
			// unreadable: every place keeps its default
		}
		return cache;
	}

	return {
		get(area) {
			const value = read()[area];
			return isValid(value) ? value : fallback;
		},
		set(area, value) {
			cache = { ...read(), [area]: value };
			try {
				globalThis.localStorage.setItem(storageKey, JSON.stringify(cache));
			} catch {
				// kept for this page only
			}
			for (const listener of listeners) listener();
		},
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
}
