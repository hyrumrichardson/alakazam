// What the battlebox pages need from the snapshot: the Legends (a deck's colors
// and face come from its Legend) and the colors in the game's order.
import { glyphUrl } from '../domain/glyphs.ts';
import { index, snapshot } from './catalog.ts';

const COLOR_ORDER = ['fury', 'calm', 'mind', 'body', 'chaos', 'order'];

const labels = new Map(((snapshot.enums?.domains ?? []) as Array<{ slug: string; label?: string }>).map((d) => [d.slug, d.label]));

export const battleboxData = {
	colors: COLOR_ORDER.map((slug) => ({ slug, label: labels.get(slug) ?? slug, icon: glyphUrl(`domain_${slug}`) ?? null })),
	legends: index.cards
		.filter((card) => card.types.includes('legend'))
		.map((card) => {
			const info = snapshot.cards[card.cardId];
			const title = card.name.replace(/,\s*starter$/i, '');
			const printing = card.printings.find((p) => p.imageIds.length > 0);
			return {
				slug: card.slug,
				name: info?.tags?.[0] ? `${info.tags[0]}, ${title}` : title,
				domains: info?.domains ?? [],
				imageId: printing?.imageIds[0] ?? null,
			};
		}),
};
