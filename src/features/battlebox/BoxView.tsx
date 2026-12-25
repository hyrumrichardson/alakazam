// One battlebox: its decks grouped by color or archetype, the color counts, a
// picker over the deck library, and the way to the printed labels.
import { useState } from 'react';
import { archetypeText, colorCounts, groupDecks, labelOf, type Battlebox, type BoxDeck, type BoxOrder } from '../../domain/battlebox.ts';
import { cleanDeckName } from '../../domain/deck.ts';
import { useBattleboxStore } from '../../state/battlebox-store.ts';
import { Button } from '../../ui/atoms/Button.tsx';
import { DomainEmblem } from '../../ui/atoms/DomainEmblem.tsx';
import { CardImage } from '../../ui/atoms/CardImage.tsx';
import styles from './Battlebox.module.css';
import { LabelEditor } from './LabelEditor.tsx';
import type { Color } from './useBox.ts';

interface BoxViewProps {
	box: Battlebox;
	inBox: BoxDeck[];
	library: BoxDeck[];
	colors: Color[];
}

const ORDERS: Array<[BoxOrder, string]> = [
	['color', 'Color'],
	['archetype', 'Archetype'],
];

export function BoxView({ box, inBox, library, colors }: BoxViewProps) {
	const update = useBattleboxStore((s) => s.update);
	const toggleDeck = useBattleboxStore((s) => s.toggleDeck);
	const remove = useBattleboxStore((s) => s.remove);
	const [confirming, setConfirming] = useState(false);
	const [picking, setPicking] = useState(inBox.length === 0);
	const [editing, setEditing] = useState<string | null>(null);

	const colorOrder = colors.map((c) => c.slug);
	const bySlug = new Map(colors.map((c) => [c.slug, c]));
	const emblems = (slugs: string[]) => slugs.map((slug) => <DomainEmblem key={slug} src={bySlug.get(slug)?.icon ?? null} label={bySlug.get(slug)?.label ?? slug} size={20} />);

	return (
		<>
			<div className="mt-5 flex flex-wrap items-center gap-2">
				<h2 className="mr-auto min-w-0 truncate text-xl font-semibold">{box.name}</h2>
				<Button
					onClick={() => {
						const name = cleanDeckName(window.prompt('Rename battlebox', box.name) ?? '');
						if (name) update(box.id, { name });
					}}
				>
					Rename
				</Button>
				{confirming ? (
					<>
						<Button
							variant="danger"
							onClick={() => {
								remove(box.id);
								window.location.hash = '';
							}}
						>
							Delete battlebox, keep decks
						</Button>
						<Button onClick={() => setConfirming(false)}>Keep</Button>
					</>
				) : (
					<Button onClick={() => setConfirming(true)}>Delete</Button>
				)}
				<Button pressed={picking} onClick={() => setPicking(!picking)}>
					Choose decks
				</Button>
				{inBox.length > 0 && (
					<Button variant="primary" href={`/battleboxes/labels#b/${box.id}`}>
						Print labels
					</Button>
				)}
				<Button variant="ghost" href="#">
					All battleboxes
				</Button>
			</div>

			{picking && (
				<fieldset className={styles.picker}>
					<legend className="label">Decks in this battlebox</legend>
					{library.length === 0 && (
						<p className="text-sm text-slate-400">
							Your library is empty.{' '}
							<a className="text-amber-300 underline" href="/decks">
								Create or import a deck
							</a>{' '}
							first.
						</p>
					)}
					{library.map(({ deck, colors: own }) => (
						<label key={deck.id} className={styles.pick}>
							<input type="checkbox" checked={box.decks.includes(deck.id)} onChange={() => toggleDeck(box.id, deck.id)} />
							<span className="min-w-0 flex-1 truncate">{deck.name}</span>
							<span className="flex shrink-0 gap-1">{emblems(own)}</span>
						</label>
					))}
				</fieldset>
			)}

			{inBox.length > 0 && (
				<>
					<div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
						<div role="group" aria-label="Group by" className="flex items-center gap-1.5">
							<span className="label mr-1">Group by</span>
							{ORDERS.map(([order, label]) => (
								<button key={order} type="button" className="pill" aria-pressed={box.order === order} onClick={() => update(box.id, { order })}>
									{label}
								</button>
							))}
						</div>
						<ul aria-label="Decks per color" className="flex flex-wrap items-center gap-3">
							{colorCounts(inBox, colorOrder).map(([slug, count]) => (
								<li key={slug} className={`flex items-center gap-1 text-sm ${count ? '' : 'opacity-50'}`}>
									{emblems([slug])}
									<span className="tnum">{count}</span>
								</li>
							))}
						</ul>
					</div>

					{groupDecks(inBox, box.order, colorOrder).map((group) => {
						const names = group.colors.map((slug) => bySlug.get(slug)?.label ?? slug).join(' + ');
						return (
							<section key={group.key} className="mt-6">
								<h3 className="flex items-center gap-2 text-sm font-semibold">
									{box.order === 'color' ? names || 'No Legend yet' : group.archetype || 'No archetype yet'}
									<span className="tnum text-slate-400">{group.decks.length}</span>
								</h3>
								<ul className="mt-2 grid gap-2">
									{group.decks.map(({ deck, colors: own, imageId }) => {
										const label = labelOf(deck);
										const open = editing === deck.id;
										return (
											<li key={deck.id} className={styles.deck}>
												<div className="flex flex-wrap items-center gap-3">
													<span className={styles.thumb}>{imageId && <CardImage imageId={imageId} role="thumb" alt="" loading="lazy" />}</span>
													<div className="min-w-0 flex-1 basis-40">
														<a className="font-semibold hover:text-amber-300" href={`/decks/build#d/${deck.id}`}>
															{deck.name}
														</a>
														<p className="text-sm text-slate-400">
															{archetypeText(label) || 'No archetype'}
															{!label.link.trim() && ' · no link for a QR code'}
														</p>
													</div>
													<span className="flex gap-1.5">{emblems(own)}</span>
													<Button size="sm" aria-expanded={open} aria-label={`Edit label for ${deck.name}`} onClick={() => setEditing(open ? null : deck.id)}>
														{open ? 'Done' : 'Edit label'}
													</Button>
												</div>
												{open && <LabelEditor deck={deck} />}
											</li>
										);
									})}
								</ul>
							</section>
						);
					})}
				</>
			)}
		</>
	);
}
