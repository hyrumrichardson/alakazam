// The battleboxes, one versioned localStorage entry beside the deck library's.
// Every change starts from what storage holds now, so two tabs do not undo each
// other; when storage is unavailable the boxes last for the visit (the deck
// store already warns about that).
import { createStore, useStore, type StoreApi } from 'zustand';
import type { Battlebox } from '../domain/battlebox.ts';
import { cleanDeckName } from '../domain/deck.ts';

const STORAGE_KEY = 'alakazam-battleboxes';
const FILE_VERSION = 1;

export interface BattleboxStoreState {
	loaded: boolean;
	boxes: Battlebox[];
	load(): void;
	/** Null for a blank name. */
	create(name: string): Battlebox | null;
	update(id: string, change: Partial<Omit<Battlebox, 'id'>>): void;
	/** Puts a deck in a box, or takes it out. */
	toggleDeck(id: string, deckId: string): void;
	remove(id: string): void;
}

function isBox(value: unknown): value is Battlebox {
	const box = value as Battlebox | null;
	return typeof box?.id === 'string' && typeof box.name === 'string' && Array.isArray(box.decks);
}

export function createBattleboxStore(): StoreApi<BattleboxStoreState> {
	return createStore<BattleboxStoreState>()((set, get) => {
		let saving = true;

		function read(): Battlebox[] {
			if (!saving) return get().boxes;
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				const boxes: unknown = raw ? JSON.parse(raw).boxes : [];
				return Array.isArray(boxes) ? boxes.filter(isBox) : [];
			} catch (err) {
				console.warn('battleboxes were unreadable', err);
				return get().boxes;
			}
		}

		function write(boxes: Battlebox[]): void {
			set({ boxes });
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: FILE_VERSION, boxes }));
			} catch (err) {
				saving = false; // memory only from here on
				console.warn('battleboxes could not be saved', err);
			}
		}

		return {
			loaded: false,
			boxes: [],
			load: () => set({ loaded: true, boxes: read() }),
			create(raw) {
				const name = cleanDeckName(raw);
				if (!name) return null;
				const box: Battlebox = { id: globalThis.crypto?.randomUUID?.() ?? `box-${Date.now().toString(36)}`, name, decks: [], order: 'color' };
				write([...read(), box]);
				return box;
			},
			update(id, change) {
				write(read().map((box) => (box.id === id ? { ...box, ...change } : box)));
			},
			toggleDeck(id, deckId) {
				write(
					read().map((box) =>
						box.id === id ? { ...box, decks: box.decks.includes(deckId) ? box.decks.filter((d) => d !== deckId) : [...box.decks, deckId] } : box,
					),
				);
			},
			remove(id) {
				write(read().filter((box) => box.id !== id));
			},
		};
	});
}

const store = createBattleboxStore();

export function useBattleboxStore<T>(selector: (state: BattleboxStoreState) => T): T {
	return useStore(store, selector);
}
