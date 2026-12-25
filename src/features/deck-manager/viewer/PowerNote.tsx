// What the runes have to pay for: the Power of each color in the main deck's
// costs, over the content under the runes while they are hovered or the split
// is being set. It takes no pointer, so nothing under it is blocked.
import type { Deck } from '../../../domain/deck.ts';
import type { GridEntry } from '../../../domain/grid-item.ts';
import { powerCosts } from '../../../domain/power-costs.ts';
import { DomainEmblem } from '../../../ui/atoms/DomainEmblem.tsx';
import type { DomainInfo } from './RuneSlider.tsx';

export function PowerNote({ deck, bySlug, domains }: { deck: Deck; bySlug: ReadonlyMap<string, GridEntry>; domains: DomainInfo[] }) {
	const costs = powerCosts(deck, bySlug);
	const info = (slug: string) => domains.find((d) => d.slug === slug);
	const label = (slug: string) => info(slug)?.label ?? slug;
	return (
		<div role="note" aria-label="Power in the main deck's costs" className="power-note">
			<p className="font-semibold text-slate-100">Power in main deck costs</p>
			{costs.length === 0 ? (
				<p className="mt-1 text-slate-400">No card in the main deck costs Power.</p>
			) : (
				<ul className="mt-1.5 grid gap-1">
					{costs.map(({ colors, power, cards }) => (
						<li key={colors.join()} data-power={colors.join()} className="flex items-center gap-2">
							<span className="flex w-10 shrink-0 gap-0.5">
								{colors.map((slug) => info(slug)?.icon && <DomainEmblem key={slug} src={info(slug)?.icon ?? null} label={label(slug)} size={18} decorative />)}
							</span>
							<span className="flex-1">{colors.map(label).join(' or ')}</span>
							<span className="text-slate-400">
								{cards} {cards === 1 ? 'card' : 'cards'}
							</span>
							<span className="min-w-6 text-right text-sm font-semibold text-slate-100">{power}</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
