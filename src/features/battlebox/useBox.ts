// The box the address names (`#b/<id>`) with its decks resolved from the
// library. `loaded` is false during the build render and the hydration pass.
import { useEffect, useMemo } from 'react';
import type { Battlebox, BoxDeck } from '../../domain/battlebox.ts';
import type { Deck } from '../../domain/deck.ts';
import { useBattleboxStore } from '../../state/battlebox-store.ts';
import { useDeckStore } from '../../state/deck-store.ts';
import { useCurrentAddress } from '../../ui/hooks/useCurrentAddress.ts';

export interface Legend {
	slug: string;
	/** "Viktor, Herald of the Arcane". */
	name: string;
	domains: string[];
	imageId: string | null;
}

/** A color of the game, in its color order. */
export interface Color {
	slug: string;
	label: string;
	icon: string | null;
}

export interface GameData {
	legends: Legend[];
	colors: Color[];
}

export interface BoxState {
	loaded: boolean;
	boxes: Battlebox[];
	/** The address names a box (that may not exist). */
	asked: boolean;
	box: Battlebox | null;
	/** The box's decks that still exist. */
	inBox: BoxDeck[];
	/** Every deck in the library. */
	library: BoxDeck[];
}

export function useBox({ legends, colors }: GameData): BoxState {
	const loadBoxes = useBattleboxStore((s) => s.load);
	const loadDecks = useDeckStore((s) => s.load);
	const loaded = useBattleboxStore((s) => s.loaded);
	const boxes = useBattleboxStore((s) => s.boxes);
	const decks = useDeckStore((s) => s.library);
	const id = /#b\/(.+)$/.exec(useCurrentAddress())?.[1];

	useEffect(() => {
		loadDecks();
		loadBoxes();
	}, [loadBoxes, loadDecks]);

	const library = useMemo(() => {
		const bySlug = new Map(legends.map((legend) => [legend.slug, legend]));
		const resolve = (deck: Deck): BoxDeck => {
			const legend = bySlug.get(deck.legend[0]?.card ?? '');
			return {
				deck,
				colors: colors.map((c) => c.slug).filter((slug) => legend?.domains.includes(slug)),
				legend: legend?.name ?? '',
				imageId: legend?.imageId ?? null,
			};
		};
		return decks.map(resolve).sort((a, b) => a.deck.name.localeCompare(b.deck.name));
	}, [decks, legends, colors]);

	const box = boxes.find((b) => b.id === id) ?? null;
	return { loaded, boxes, asked: id !== undefined, box, inBox: library.filter((d) => box?.decks.includes(d.deck.id)), library };
}
