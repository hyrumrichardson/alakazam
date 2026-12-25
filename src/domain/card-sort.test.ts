import { describe, expect, it } from 'vitest';
import { compareCards, sortSlots, type SortKey } from './card-sort.ts';
import type { GridEntry } from './grid-item.ts';

const card = (slug: string, extra: Partial<GridEntry>): GridEntry => ({ slug, name: slug, meta: '', art: null, types: ['unit'], rarities: ['common'], sets: ['OGN'], variants: 1, text: '', ...extra });
const CARDS = [
	card('ant', { energy: 5, might: 4, domains: ['mind'], rarities: ['showcase', 'rare'] }),
	card('bee', { energy: 2, might: 1, domains: ['calm', 'fury'], sets: ['ARC'] }),
	card('cat', { energy: 2, types: ['spell'], domains: ['fury'], rarities: ['showcase', 'common'] }),
	card('dog', { types: ['legend'], domains: ['fury'], rarities: ['epic'] }),
];
const order = (key: SortKey, descending = false) => CARDS.slice().sort(compareCards({ key, descending })).map((c) => c.slug).join(' ');

describe('compareCards', () => {
	it.each<[SortKey, boolean, string]>([
		['name', true, 'dog cat bee ant'],
		['energy', false, 'bee cat ant dog'],
		['energy', true, 'ant bee cat dog'], // no Energy: last either way
		['might', true, 'ant bee cat dog'],
		['type', false, 'dog bee ant cat'], // ties by Energy
		['domain', false, 'cat dog ant bee'],
		['rarity', false, 'bee cat ant dog'],
		['set', false, 'bee cat ant dog'],
	])('%s, descending %s', (key, descending, expected) => {
		expect(order(key, descending)).toBe(expected);
	});

	it('orders deck rows, unknown cards last', () => {
		const slots = ['gone', 'ant', 'bee'].map((slug) => ({ card: slug, qty: 1 }));
		const sorted = sortSlots(slots, new Map(CARDS.map((c) => [c.slug, c])), { key: 'energy', descending: false });
		expect(sorted.map((slot) => slot.card)).toEqual(['bee', 'ant', 'gone']);
	});
});
