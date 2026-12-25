// Import a list: paste a deck as text, see what was read and what was not, then
// save it as a new deck (deck-library spec, "Import a pasted deck list"). Nothing
// is saved before Import; Cancel, Escape or a backdrop click discards the text.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cleanDeckName, DECK_NAME_MAX, type Deck } from '../../domain/deck.ts';
import { importDeckList } from '../../domain/deck-import.ts';
import type { DeckRuleIndexes } from '../../domain/deck-rules.ts';
import { Button } from '../../ui/atoms/Button.tsx';
import { TextField } from '../../ui/atoms/Field.tsx';
import styles from './DeckLibrary.module.css';

interface ImportDeckDialogProps {
	open: boolean;
	idx: DeckRuleIndexes | null;
	onCancel: () => void;
	onImport: (deck: Deck) => void;
}

const EXAMPLE = 'Legend:\n1 LeBlanc, Deceiver\n\nChampion:\n1 LeBlanc, Everywhere At Once\n\nMain Deck:\n3 Soaring Scout\n…';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function ImportDeckDialog({ open, idx, onCancel, onImport }: ImportDeckDialogProps) {
	const [text, setText] = useState('');
	const [name, setName] = useState('');
	const textRef = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		if (open) textRef.current?.focus();
	}, [open]);

	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') onCancel();
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [open, onCancel]);

	const result = useMemo(() => (idx && text.trim() ? importDeckList(text, idx) : null), [idx, text]);
	const suggested = result?.deck.name || 'Imported deck';

	return (
		<div
			id="deck-import-modal"
			hidden={!open}
			className={styles.backdrop}
			role="dialog"
			aria-modal="true"
			aria-labelledby="deck-import-title"
			onClick={(event) => {
				if (event.target === event.currentTarget) onCancel(); // backdrop click
			}}
		>
			<div className={styles.dialog}>
				<h2 id="deck-import-title" className="text-base font-semibold">
					Import a list
				</h2>

				<label className="mt-4 block">
					<span className="label">Deck list</span>
					<textarea
						ref={textRef}
						id="import-text"
						className={`field ${styles.importText}`}
						placeholder={EXAMPLE}
						spellCheck={false}
						autoComplete="off"
						value={text}
						onChange={(event) => setText(event.target.value)}
					/>
				</label>

				<label className="mt-4 block">
					<span className="label">Deck name</span>
					<TextField
						id="import-name"
						placeholder={suggested}
						autoComplete="off"
						maxLength={DECK_NAME_MAX}
						className="mt-1.5 h-11 w-full"
						value={name}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>

				<div role="status" className={styles.importReport}>
					{result && (
						<>
							<p className="text-slate-300">{plural(result.matched, 'card')} matched.</p>
							{result.unmatched.length > 0 && (
								<section>
									<h3 className="font-semibold text-red-300">{plural(result.unmatched.length, 'line')} not matched, left out of the deck</h3>
									<ul>
										{result.unmatched.map((miss) => (
											<li key={miss.line}>
												Line {miss.line}: “{miss.text}” ({miss.why})
											</li>
										))}
									</ul>
								</section>
							)}
							{result.warnings.length > 0 && (
								<section>
									<h3 className="font-semibold text-amber-300">Check these</h3>
									<ul>
										{result.warnings.map((warning, i) => (
											<li key={i}>{warning}</li>
										))}
									</ul>
								</section>
							)}
						</>
					)}
				</div>

				<div className="mt-5 flex justify-end gap-2">
					<Button id="import-cancel" onClick={onCancel}>
						Cancel
					</Button>
					<Button
						id="import-accept"
						variant="primary"
						disabled={!result?.matched}
						onClick={() => {
							if (result) onImport({ ...result.deck, name: cleanDeckName(name) || suggested });
						}}
					>
						Import deck
					</Button>
				</div>
			</div>
		</div>
	);
}
