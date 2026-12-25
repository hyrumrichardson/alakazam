// The battleboxes page (island, client:load; battlebox spec): the list of
// boxes, or the box the address names.
import { useState } from 'react';
import { DECK_NAME_MAX } from '../../domain/deck.ts';
import { useBattleboxStore } from '../../state/battlebox-store.ts';
import { useDeckStore } from '../../state/deck-store.ts';
import { Button } from '../../ui/atoms/Button.tsx';
import { TextField } from '../../ui/atoms/Field.tsx';
import { EmptyState } from '../../ui/molecules/EmptyState.tsx';
import { BoxView } from './BoxView.tsx';
import styles from './Battlebox.module.css';
import { useBox, type GameData } from './useBox.ts';

export function Battleboxes(game: GameData) {
	const { loaded, boxes, asked, box, inBox, library } = useBox(game);
	const create = useBattleboxStore((s) => s.create);
	const problem = useDeckStore((s) => s.problem);
	const [name, setName] = useState('');

	if (!loaded) return null;
	const known = new Set(library.map((d) => d.deck.id));

	return (
		<>
			{problem && (
				<div className="callout mt-4" data-tone="warning">
					{problem}
				</div>
			)}
			{box ? (
				<BoxView key={box.id} box={box} inBox={inBox} library={library} colors={game.colors} />
			) : asked ? (
				<EmptyState className="mt-6" action={<Button href="/battleboxes">All battleboxes</Button>}>
					This battlebox does not exist in this browser. It may have been deleted.
				</EmptyState>
			) : (
				<>
					<form
						className="mt-5 flex max-w-xl items-end gap-2"
						onSubmit={(event) => {
							event.preventDefault();
							const made = create(name);
							if (made) window.location.hash = `b/${made.id}`;
						}}
					>
						<label className="min-w-0 flex-1">
							<span className="label">New battlebox</span>
							<TextField className="mt-1.5 w-full" placeholder="e.g. Paper decks" maxLength={DECK_NAME_MAX} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
						</label>
						<Button type="submit" variant="primary" disabled={!name.trim()}>
							Create
						</Button>
					</form>
					<ul className="mt-6 grid gap-2">
						{boxes.map((b) => {
							const count = b.decks.filter((id) => known.has(id)).length;
							return (
								<li key={b.id}>
									<a className={styles.boxLink} href={`#b/${b.id}`}>
										<span className="truncate font-semibold">{b.name}</span>
										<span className="tnum shrink-0 text-sm text-slate-400">
											{count} {count === 1 ? 'deck' : 'decks'}
										</span>
									</a>
								</li>
							);
						})}
					</ul>
					{boxes.length === 0 && <p className="text-sm text-slate-400">No battleboxes yet. Name one, then add decks to it from your library.</p>}
				</>
			)}
		</>
	);
}
