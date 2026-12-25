// What a deck's label says. The fields keep a draft and save when one is left,
// so a deck does not jump to another archetype group while its name is typed.
import { useState } from 'react';
import { ARCHETYPES, labelOf, MAX_KEY_CARDS, MAX_RATING, MAX_TIPS, RATINGS } from '../../domain/battlebox.ts';
import type { Deck, DeckLabel } from '../../domain/deck.ts';
import { useDeckStore } from '../../state/deck-store.ts';
import { SelectField, TextField } from '../../ui/atoms/Field.tsx';
import styles from './Battlebox.module.css';

const LIST_ID = 'archetype-names';

export function LabelEditor({ deck }: { deck: Deck }) {
	const setLabel = useDeckStore((s) => s.setLabel);
	const [draft, setDraft] = useState<DeckLabel>(() => labelOf(deck));
	const change = (part: Partial<DeckLabel>) => setDraft((prev) => ({ ...prev, ...part }));
	const save = () => setLabel(deck.id, draft);

	return (
		<div className={styles.editor}>
			<datalist id={LIST_ID}>
				{ARCHETYPES.map((name) => (
					<option key={name} value={name} />
				))}
			</datalist>
			<label>
				<span className="label">Archetype</span>
				<TextField className="mt-1 w-full" list={LIST_ID} maxLength={30} value={draft.archetype} onChange={(e) => change({ archetype: e.target.value })} onBlur={save} />
			</label>
			<label>
				<span className="label">Second archetype</span>
				<TextField className="mt-1 w-full" list={LIST_ID} maxLength={30} value={draft.subArchetype} onChange={(e) => change({ subArchetype: e.target.value })} onBlur={save} />
			</label>
			<label className={styles.full}>
				<span className="label">Decklist link (QR code)</span>
				<TextField className="mt-1 w-full" type="url" placeholder="https://" maxLength={500} value={draft.link} onChange={(e) => change({ link: e.target.value })} onBlur={save} />
			</label>
			<div className={`${styles.full} grid grid-cols-3 gap-3`}>
				{RATINGS.map(([key, name]) => (
					<label key={key}>
						<span className="label">{name}</span>
						<SelectField
							className="mt-1 w-full"
							value={draft.ratings[key] ?? ''}
							onChange={(e) => change({ ratings: { ...draft.ratings, [key]: Number(e.target.value) || undefined } })}
							onBlur={save}
						>
							<option value="">Not rated</option>
							{Array.from({ length: MAX_RATING }, (_, i) => (
								<option key={i} value={i + 1}>
									{i + 1}
								</option>
							))}
						</SelectField>
					</label>
				))}
			</div>
			<label>
				<span className="label">Key cards, one per line (up to {MAX_KEY_CARDS})</span>
				<textarea className={`field ${styles.lines}`} value={draft.keyCards} onChange={(e) => change({ keyCards: e.target.value })} onBlur={save} />
			</label>
			<label>
				<span className="label">Strategy tips, one per line (up to {MAX_TIPS})</span>
				<textarea className={`field ${styles.lines}`} value={draft.tips} onChange={(e) => change({ tips: e.target.value })} onBlur={save} />
			</label>
		</div>
	);
}
