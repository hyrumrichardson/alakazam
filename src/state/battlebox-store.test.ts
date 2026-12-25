import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBattleboxStore } from './battlebox-store.ts';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const opened = () => {
	const store = createBattleboxStore();
	store.getState().load();
	return store.getState;
};

describe('battlebox store', () => {
	it('keeps boxes, their decks and their order across visits', () => {
		const s = opened();
		const box = s().create('  Paper  ')!;
		s().toggleDeck(box.id, 'a');
		s().toggleDeck(box.id, 'b');
		s().toggleDeck(box.id, 'a');
		s().update(box.id, { order: 'archetype' });
		expect(opened()().boxes).toEqual([{ id: box.id, name: 'Paper', decks: ['b'], order: 'archetype' }]);
		s().remove(box.id);
		expect(opened()().boxes).toEqual([]);
	});

	it('refuses a blank name', () => {
		expect(opened()().create('  ')).toBeNull();
	});

	it('does not undo what another tab saved', () => {
		const one = opened();
		const two = opened();
		one().create('First');
		two().create('Second');
		expect(two().boxes.map((b) => b.name)).toEqual(['First', 'Second']);
	});

	it('works for the visit when storage refuses', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		const s = opened();
		s().create('First');
		s().create('Second');
		expect(s().boxes).toHaveLength(2);
	});
});
