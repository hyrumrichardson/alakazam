import { describe, expect, it } from 'vitest';
import { foldText, parseCardQuery, SEARCH_HELP } from './card-search.ts';
import type { GridEntry } from './grid-item.ts';

const card = (slug: string, name: string, types: string[], extra: Partial<GridEntry> = {}, rules = ''): GridEntry => ({
	slug,
	name,
	meta: '',
	art: null,
	types,
	rarities: ['common'],
	sets: ['OGN'],
	variants: 1,
	text: `${name}\n${rules}`,
	...extra,
});

const CARDS = [
	card('ahri', 'Ahri, Alluring', ['unit'], { energy: 5, might: 4, power: 1, domains: ['calm'], superTypes: ['champion'], tags: ['Ahri', 'Ionia'], rarities: ['rare', 'showcase'] }, 'When I hold, draw 1.'),
	card('kaisa', 'Kai’Sa, Survivor', ['unit'], { energy: 2, might: 3, domains: ['fury'], superTypes: ['champion'], keywords: ['Tank'], sets: ['OGNX'] }),
	card('poro', 'Tiny Poro', ['unit'], { energy: 2, might: 2, domains: ['neutral'], tags: ['Poro'] }, 'Draw a card, then discard 1.'),
	card('duo', 'Twin Blast', ['spell'], { energy: 0, domains: ['calm', 'mind'], keywords: ['Quick-Draw'], rarities: ['epic'] }),
	card('fox', 'Nine-Tailed Fox', ['legend'], { domains: ['calm', 'mind'], tags: ['Ahri'], rarities: ['uncommon'] }),
];

const find = (query: string) => {
	const parsed = parseCardQuery(query);
	return CARDS.filter((entry) => parsed.matches(entry, foldText(entry.text))).map((entry) => entry.slug);
};

describe('parseCardQuery', () => {
	it.each<[string, string[]]>([
		// stats: a card without the stat never matches
		['e:2', ['kaisa', 'poro']],
		['E=2', ['kaisa', 'poro']],
		['e:0', ['duo']],
		['e<=2', ['kaisa', 'poro', 'duo']],
		['e>2', ['ahri']],
		['e!=2', ['ahri', 'duo']],
		['might>=3 power:1', ['ahri']],
		['m>e', ['kaisa']],
		// domains
		['c:calm', ['ahri', 'duo', 'fox']],
		['c=calm', ['ahri']],
		['c:mind,calm', ['duo', 'fox']],
		['c:f', ['kaisa']],
		['id:calm', ['ahri', 'poro']],
		// types, tags, keywords, text, name, rarity, set
		['t:champion', ['ahri', 'kaisa']],
		['t:poro', ['poro']],
		['k:quick-draw', ['duo']],
		['o:"draw 1"', ['ahri']],
		['o:ahri', []],
		["n:kai'sa", ['kaisa']],
		['r:epic', ['duo']],
		['r>=rare', ['ahri', 'duo']],
		['s:ogn e:2', ['poro']],
		// words
		['alluring ahri', ['ahri']],
		['"ahri alluring"', []],
		['nine-tailed', ['fox']],
		// combining
		['-t:unit', ['duo', 'fox']],
		['t:spell or t:legend', ['duo', 'fox']],
		['e:2 (c:fury or t:poro)', ['kaisa', 'poro']],
		['t:unit -(e:2 or e:3)', ['ahri']],
		['t:legend or t:unit e:5', ['ahri', 'fox']],
	])('%s', (query, slugs) => {
		expect(find(query)).toEqual(slugs);
	});

	it.each(['', '  ', 'e:', '-', 'or', '(', ')', '"', 'k:"', '()', '-()', 'or or'])('shows everything while "%s" is being typed', (query) => {
		expect(find(query)).toHaveLength(CARDS.length);
		expect(parseCardQuery(query).ignored).toEqual([]);
	});

	it.each(['foo:bar', 'e:two', 'c:purple', 'c:c', 'r:mythic', 't>unit', 'id>calm', 'constructor:x'])('leaves out and names "%s"', (term) => {
		expect(find(`ahri ${term}`)).toEqual(find('ahri'));
		expect(parseCardQuery(`ahri ${term}`).ignored).toEqual([term]);
	});

	it('keeps text that only looks like a term searchable', () => {
		expect(parseCardQuery(':rb_might:').ignored).toEqual([]);
	});

	it('says when the search names colors', () => {
		expect(parseCardQuery('c:fury').usesColor).toBe(true);
		expect(parseCardQuery('id:fury').usesColor).toBe(true);
		expect(parseCardQuery('e:2 c:').usesColor).toBe(false);
	});

	it('every example in the help is understood', () => {
		for (const [example] of SEARCH_HELP) expect(parseCardQuery(example).ignored).toEqual([]);
	});
});
