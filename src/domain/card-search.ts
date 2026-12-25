// The card search language, after Scryfall's (card-catalog-browser spec, "Search
// syntax"): `e:2 t:unit -k:tank o:"draw 1"`. Words match the name or the printed
// text, terms are all required, and `or`, `-` and parentheses combine them.
// Pure and shared by the catalog grid and the deck manager's browser.
//
// A term that cannot be read is left out and reported rather than matching
// nothing, and a term still being typed (`e:`) is left out silently.

import type { GridEntry } from './grid-item.ts';

/** Lower case with straight quotes: the catalog prints "Kai’Sa", people type "Kai'Sa". */
export function foldText(text: string): string {
	return text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

export interface CardQuery {
	/** `text` is the entry's folded `text`, computed once by the caller. */
	matches(entry: GridEntry, text: string): boolean;
	/** Terms left out because they make no sense, as typed. */
	ignored: string[];
	/** The query names colors itself, so preselected color filters should give way. */
	usesColor: boolean;
}

/** What the help lists: an example and what it finds. */
export const SEARCH_HELP: ReadonlyArray<[example: string, meaning: string]> = [
	['e:2  e<=3', 'Energy cost'],
	['m>=5  p:1', 'Might, Power'],
	['m>e', 'Compare two stats'],
	['c:fury  c:mind,order', 'Has these domains'],
	['c=mind', 'Exactly these domains'],
	['id:mind,order', 'Playable with these domains'],
	['t:unit  t:champion  t:poro', 'Type or tag'],
	['k:tank', 'Keyword'],
	['o:"draw 1"', 'Printed text'],
	['n:ahri', 'Name'],
	['r:epic  r>=rare', 'Rarity'],
	['s:ogn', 'Set code'],
	['-t:spell', 'Not'],
	['t:gear or (t:unit e:1)', 'Either, grouped'],
];

type Test = (entry: GridEntry, text: string) => boolean;
type Operator = ':' | '=' | '!=' | '<' | '>' | '<=' | '>=';
type Stat = 'energy' | 'might' | 'power';

const FIELDS: Record<string, string> = {
	e: 'energy',
	energy: 'energy',
	cost: 'energy',
	m: 'might',
	might: 'might',
	p: 'power',
	power: 'power',
	c: 'color',
	color: 'color',
	d: 'color',
	domain: 'color',
	id: 'identity',
	identity: 'identity',
	t: 'type',
	type: 'type',
	is: 'type',
	tag: 'type',
	k: 'keyword',
	kw: 'keyword',
	keyword: 'keyword',
	o: 'text',
	text: 'text',
	n: 'name',
	name: 'name',
	r: 'rarity',
	rarity: 'rarity',
	s: 'set',
	set: 'set',
};

const DOMAINS = ['fury', 'calm', 'mind', 'body', 'chaos', 'order', 'neutral', 'colorless'];
/** Domains that ask for no color, so they fit beside any. */
const ANYWHERE = ['neutral', 'colorless'];
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'showcase'];
const ALL: Test = () => true;

function compare(a: number, operator: Operator, b: number): boolean {
	switch (operator) {
		case '<':
			return a < b;
		case '>':
			return a > b;
		case '<=':
			return a <= b;
		case '>=':
			return a >= b;
		case '!=':
			return a !== b;
		default:
			return a === b;
	}
}

function statTest(stat: Stat, operator: Operator, value: string): Test | null {
	const other = FIELDS[value];
	if (other === 'energy' || other === 'might' || other === 'power') {
		return (entry) => entry[stat] !== undefined && entry[other] !== undefined && compare(entry[stat], operator, entry[other]);
	}
	if (!/^\d+$/.test(value)) return null;
	return (entry) => entry[stat] !== undefined && compare(entry[stat], operator, Number(value));
}

function colorTest(operator: Operator, value: string, identity: boolean): Test | null {
	// A domain may be shortened as long as it is clear: "f", "ch".
	const wanted = value.split(',').filter(Boolean).map((part) => DOMAINS.filter((domain) => domain.startsWith(part)));
	if (wanted.length === 0 || wanted.some((found) => found.length !== 1)) return null;
	const colors = wanted.map((found) => found[0]!);
	const has = (entry: GridEntry) => entry.domains ?? [];
	const within: Test = (entry) => has(entry).length > 0 && has(entry).every((d) => colors.includes(d) || (identity && ANYWHERE.includes(d)));
	const covers: Test = (entry) => colors.every((c) => has(entry).includes(c));
	if (identity) return operator === ':' || operator === '=' || operator === '<=' ? within : null;
	switch (operator) {
		case ':':
		case '>=':
			return covers;
		case '=':
			return (entry, text) => covers(entry, text) && within(entry, text);
		case '!=':
			return (entry, text) => !(covers(entry, text) && within(entry, text));
		case '<=':
			return within;
		default:
			return null;
	}
}

function rarityTest(operator: Operator, value: string): Test | null {
	const wanted = RARITIES.findIndex((rarity) => rarity.startsWith(value));
	if (wanted < 0) return null;
	if (operator === '!=') return (entry) => !entry.rarities.includes(RARITIES[wanted]!);
	return (entry) => entry.rarities.some((rarity) => RARITIES.includes(rarity) && compare(RARITIES.indexOf(rarity), operator, wanted));
}

function fieldTest(field: string, operator: Operator, value: string): Test | null {
	switch (field) {
		case 'energy':
		case 'might':
		case 'power':
			return statTest(field, operator, value);
		case 'color':
		case 'identity':
			return colorTest(operator, value, field === 'identity');
		case 'rarity':
			return rarityTest(operator, value);
	}
	// The rest is text: only "is" and "is not" mean anything.
	let test: Test;
	switch (field) {
		case 'type':
			test = (entry) => [...entry.types, ...(entry.superTypes ?? []), ...(entry.tags ?? [])].some((type) => foldText(type).includes(value));
			break;
		case 'keyword':
			test = (entry) => (entry.keywords ?? []).some((keyword) => foldText(keyword).startsWith(value));
			break;
		case 'text':
			test = (entry, text) => text.slice(entry.name.length).includes(value); // `text` opens with the name
			break;
		case 'name':
			test = (entry) => foldText(entry.name).includes(value);
			break;
		default:
			test = (entry) => entry.sets.some((set) => foldText(set) === value);
	}
	if (operator === '!=') return (entry, text) => !test(entry, text);
	return operator === ':' || operator === '=' ? test : null;
}

/** A parenthesis, a `field:"quoted value"`, a quoted phrase, or a run of anything else. */
const TOKEN = /-?\(|\)|-?(?:[a-z]+(?:!=|<=|>=|[:=<>]))?"[^"]*"?|[^\s()]+/g;
const TERM = /^([a-z]+)(!=|<=|>=|[:=<>])(.*)$/s;

export function parseCardQuery(query: string): CardQuery {
	const tokens = foldText(query).match(TOKEN) ?? [];
	const ignored: string[] = [];
	let usesColor = false;
	let at = 0;

	function term(token: string): Test {
		if (token === '-') return ALL;
		const negated = token.length > 1 && token.startsWith('-');
		const body = negated ? token.slice(1) : token;
		const [, key = '', operator, raw = ''] = TERM.exec(body) ?? [];
		const unquote = (text: string) => text.replace(/^"|"$/g, '');
		let test: Test | null;
		if (operator) {
			const value = unquote(raw).trim();
			if (!value) return ALL; // still being typed
			const field = Object.hasOwn(FIELDS, key) ? FIELDS[key]! : '';
			test = field ? fieldTest(field, operator as Operator, value) : null;
			if (!test) {
				ignored.push(token);
				return ALL;
			}
			if (field === 'color' || field === 'identity') usesColor = true;
		} else {
			const words = unquote(body);
			if (!words) return ALL;
			test = (_entry, text) => text.includes(words);
		}
		const found = test;
		return negated ? (entry, text) => !found(entry, text) : found;
	}

	/** Terms up to a closing parenthesis: groups of "and" parted by "or". */
	function group(nested: boolean): Test {
		const options: Test[][] = [[]];
		while (at < tokens.length) {
			const token = tokens[at++]!;
			if (token === ')') {
				if (nested) break;
				continue;
			}
			const current = options[options.length - 1]!;
			if (token === 'or') {
				if (current.length > 0) options.push([]);
			} else if (token === '(' || token === '-(') {
				const inner = group(true);
				if (inner !== ALL) current.push(token === '(' ? inner : (entry, text) => !inner(entry, text));
			} else if (token !== 'and') {
				const test = term(token);
				if (test !== ALL) current.push(test);
			}
		}
		const filled = options.filter((tests) => tests.length > 0);
		if (filled.length === 0) return ALL;
		return (entry, text) => filled.some((tests) => tests.every((test) => test(entry, text)));
	}

	const matches = group(false);
	return { matches, ignored, usesColor };
}
