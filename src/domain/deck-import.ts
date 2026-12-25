// Pasted deck lists (deck-library spec, "Import a pasted deck list"): plain text
// in, a deck plus everything that did not fit out. Pure: the caller passes the
// rule indexes, and nothing is saved here.
//
// Two list habits differ from this app's model. Lists write a Legend as
// "LeBlanc, Deceiver" where the catalog has the title "Deceiver" and the tag
// "LeBlanc"; and they count the Champion apart from the main deck, where here
// its copy is one of the main deck's forty.

import { cleanDeckName, createDeck, DECK_RULES, deckTotalCopies, qtyOf, SECTION_CARD_TYPES, SECTION_LABELS, sectionTotal, type Deck, type SectionKey } from './deck.ts';
import { naturalSection, settleChampion, withQty } from './deck-editing.ts';
import type { DeckRuleIndexes } from './deck-rules.ts';

export interface UnmatchedLine {
	/** 1-based line number in the pasted text. */
	line: number;
	text: string;
	why: string;
}

export interface DeckImport {
	/** The matched cards. Its id is blank until the library adopts it. */
	deck: Deck;
	/** Copies matched to a card. */
	matched: number;
	/** Lines left out of the deck. */
	unmatched: UnmatchedLine[];
	/** Counts that are off, and cards moved to the section their type needs. */
	warnings: string[];
}

type ListSection = SectionKey | 'champion';

/** Section headers, compared as `nameKey` leaves them. */
const HEADERS: Record<string, ListSection> = {
	legend: 'legend',
	legends: 'legend',
	champion: 'champion',
	champions: 'champion',
	chosenchampion: 'champion',
	main: 'main',
	maindeck: 'main',
	deck: 'main',
	battlefield: 'battlefields',
	battlefields: 'battlefields',
	rune: 'rune',
	runes: 'rune',
	runepool: 'rune',
	runedeck: 'rune',
	side: 'side',
	sideboard: 'side',
	sidedeck: 'side',
};

/** The side deck a tournament list brings. Fewer is legal, so this only warns. */
const EXPECTED_SIDE = DECK_RULES.sideLimit;

/** A name without capitals, accents, spaces or punctuation. */
export function nameKey(name: string): string {
	return name
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]/gu, '');
}

/** Name key -> slug; null when a shortened name could mean several cards. */
function buildNameLookup(idx: DeckRuleIndexes): Map<string, string | null> {
	const lookup = new Map<string, string | null>();
	const aliases = new Map<string, string | null>();
	const add = (map: Map<string, string | null>, name: string, slug: string) => {
		const key = nameKey(name);
		const held = map.get(key);
		map.set(key, held === undefined || held === slug ? slug : null);
	};
	for (const [slug, name] of Object.entries(idx.names)) {
		add(lookup, name, slug);
		const info = idx.cards[slug];
		if (!info?.types.includes('legend')) continue;
		// The catalog marks some Legends "…, Starter"; lists leave that off.
		for (const title of new Set([name, name.replace(/,\s*starter$/i, '')])) {
			add(aliases, title, slug);
			for (const tag of info.tags) add(aliases, `${tag}, ${title}`, slug);
		}
	}
	// A card's own name always wins over another card's alias.
	for (const [key, slug] of aliases) if (!lookup.has(key)) lookup.set(key, slug);
	return lookup;
}

function findCard(lookup: Map<string, string | null>, name: string): string | null | undefined {
	const exact = lookup.get(nameKey(name));
	if (exact !== undefined) return exact;
	// "Deathgrip (OGN-123)": a trailing note is not part of the name.
	return lookup.get(nameKey(name.replace(/\s*\([^()]*\)\s*$/, '')));
}

function headerOf(text: string): ListSection | undefined {
	// "Main Deck (39):" and "Main Deck: 39" are still the main deck.
	const key = nameKey(text.replace(/[\s(:[]*\d+[\s)\]:]*$/, ''));
	return Object.hasOwn(HEADERS, key) ? HEADERS[key] : undefined;
}

function countWarning(label: string, count: number, expected: number): string[] {
	return count === expected ? [] : [`${label}: ${count}, expected ${expected}`];
}

export function importDeckList(text: string, idx: DeckRuleIndexes): DeckImport {
	const lookup = buildNameLookup(idx);
	const unmatched: UnmatchedLine[] = [];
	const moved: string[] = [];
	let deck = createDeck('', '', '');
	let section: ListSection | null = null;
	let legendName = '';
	let championCount = 0;

	text.split(/\r\n|\r|\n/).forEach((raw, i) => {
		const line = raw.trim();
		if (!line) return;
		const counted = /^(\d+)\s*[x×]?\s+(.+)$/i.exec(line);
		if (!counted) {
			const header = headerOf(line);
			if (header) {
				section = header;
				return;
			}
		}
		const reject = (why: string) => unmatched.push({ line: i + 1, text: line, why });

		// A bare name is one copy.
		const qty = counted ? Number(counted[1]) : 1;
		const name = counted ? counted[2]! : line;
		const slug = findCard(lookup, name);
		if (slug === undefined) return reject('no card with this name');
		if (slug === null) return reject('more than one card fits this name');
		if (qty < 1 || qty > DECK_RULES.mainSize) return reject('not a usable count');

		const natural = naturalSection(idx, slug);
		if (!natural) return reject('this card does not go in a deck');
		const asked: SectionKey | null = section === 'champion' ? 'main' : section;
		const fits = asked && idx.cards[slug]!.types.some((type) => SECTION_CARD_TYPES[asked].includes(type));
		const target = fits ? asked : natural;
		if (asked && !fits) moved.push(`${idx.names[slug]} was moved to ${SECTION_LABELS[target]}`);

		// the first copy under Champion is the chosen one; the rest are main-deck cards
		let copies = qty;
		if (section === 'champion' && target === 'main') {
			championCount += qty;
			if (!deck.champion) {
				deck.champion = slug;
				copies -= 1;
			}
		}
		deck = withQty(deck, target, slug, qtyOf(deck[target], slug) + copies);
		if (target === 'legend') legendName ||= name;
	});

	const picked = deck.champion;
	deck = { ...settleChampion(deck, idx), name: cleanDeckName(legendName) };
	const matched = deckTotalCopies(deck);
	const warnings = [
		...moved,
		...countWarning('Legend', sectionTotal(deck.legend), DECK_RULES.legends),
		...countWarning('Champion', championCount, 1),
		...(picked && !deck.champion && deck.legend.length ? [`${idx.names[picked]} cannot be this Legend's Champion`] : []),
		...countWarning('Main deck', sectionTotal(deck.main), DECK_RULES.mainSize),
		...countWarning('Battlefields', sectionTotal(deck.battlefields), DECK_RULES.battlefieldCount),
		...countWarning('Runes', sectionTotal(deck.rune), DECK_RULES.runeSize),
		...countWarning('Side deck', sectionTotal(deck.side), EXPECTED_SIDE),
	];
	return { deck, matched, unmatched, warnings };
}
