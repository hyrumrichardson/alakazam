import { describe, expect, it } from 'vitest';
import { archetypeText, chunk, colorCounts, filledLines, groupDecks, labelHeading, labelOf, type BoxDeck } from './battlebox.ts';
import { createDeck } from './deck.ts';

const COLORS = ['fury', 'calm', 'mind'];

const item = (name: string, colors: string[], archetype = ''): BoxDeck => {
	const deck = createDeck(name, name, '');
	return { deck: { ...deck, label: { ...labelOf(deck), archetype } }, colors, legend: '', imageId: null };
};

const shape = (items: BoxDeck[], order: 'color' | 'archetype') => groupDecks(items, order, COLORS).map((g) => [g.key, g.decks.map((d) => d.deck.name)]);

describe('groupDecks', () => {
	const decks = [item('Zed', ['mind'], 'tempo'), item('None', []), item('Lux', ['fury', 'mind'], 'Control'), item('Ahri', ['calm', 'mind'], 'Tempo '), item('Annie', ['fury'], 'Aggro'), item('Ari', ['calm', 'mind'], 'Tempo')];

	it('by color: the game order, one color before its pairs, no color last', () => {
		expect(shape(decks, 'color')).toEqual([
			['fury', ['Annie']],
			['fury+mind', ['Lux']],
			['calm+mind', ['Ahri', 'Ari']],
			['mind', ['Zed']],
			['', ['None']],
		]);
	});

	it('by archetype: capitals and spaces do not split a group, no archetype last', () => {
		expect(shape(decks, 'archetype')).toEqual([
			['aggro', ['Annie']],
			['control', ['Lux']],
			['tempo', ['Ahri', 'Ari', 'Zed']],
			['', ['None']],
		]);
	});

	it('counts every color, also the ones nobody plays', () => {
		expect(colorCounts([decks[2]!, decks[4]!], COLORS)).toEqual([['fury', 2], ['calm', 0], ['mind', 1]]);
	});
});

describe('label text', () => {
	it('splits a name at its first comma, else puts the Legend under it', () => {
		expect(labelHeading('Viktor, Herald of the Arcane', 'x')).toEqual({ name: 'Viktor', title: 'Herald of the Arcane' });
		expect(labelHeading('Fox Tricks', 'Ahri, Nine-Tailed Fox')).toEqual({ name: 'Fox Tricks', title: 'Ahri, Nine-Tailed Fox' });
	});

	it('joins the archetypes that are filled', () => {
		const label = labelOf(createDeck('x', 'x', ''));
		expect(archetypeText(label)).toBe('');
		expect(archetypeText({ ...label, archetype: 'Control', subArchetype: 'Tokens' })).toBe('Control / Tokens');
	});

	it('keeps filled lines only, up to the limit', () => {
		expect(filledLines(' a \n\nb\nc', 2)).toEqual(['a', 'b']);
	});

	it('pages hold a fixed number of labels', () => {
		expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
	});
});
