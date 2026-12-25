// The deck's bar (deck-manager spec): its name, edited in place for an owned
// deck (Enter saves, Escape cancels) and plain text for a shared one; the
// verdict; and Copy decklist, Copy deck link, Save as my deck, All decks.
import { useRef, useState, type ReactNode } from 'react';
import { VerdictBadge } from '../../ui/molecules/VerdictBadge.tsx';

const COPIED_MS = 1600;

/** Says on itself, for a moment, how the copying went. */
function CopyButton({ id, label, done, hidden, onCopy }: { id: string; label: string; done: string; hidden?: boolean; onCopy(): Promise<void> }) {
	const [note, setNote] = useState<string | null>(null);
	const timer = useRef(0);
	return (
		<button
			id={id}
			type="button"
			className="btn"
			hidden={hidden}
			onClick={async () => {
				setNote(await onCopy().then(() => done, () => 'Could not copy'));
				window.clearTimeout(timer.current);
				timer.current = window.setTimeout(() => setNote(null), COPIED_MS);
			}}
		>
			{note ?? label}
		</button>
	);
}

interface DeckBarProps {
	/** Null while no deck is open (the bar shows `fallbackTitle`). */
	name: string | null;
	fallbackTitle: string;
	/** Shown under the fallback title; an open deck has no line there. */
	fallbackMeta?: string;
	shared: boolean;
	legal: boolean | null;
	/** The legality checklist, revealed while the verdict pill is hovered or focused. */
	legality?: ReactNode;
	onRename(name: string): boolean;
	onCopyList(): Promise<void>;
	onShare(): Promise<void>;
	onSaveShared(): void;
}

export function DeckBar({ name, fallbackTitle, fallbackMeta, shared, legal, legality, onRename, onCopyList, onShare, onSaveShared }: DeckBarProps) {
	const [draft, setDraft] = useState<string | null>(null);
	const cancelled = useRef(false);

	const open = name !== null;
	const editable = open && !shared;
	const title = name || (open ? 'Deck' : fallbackTitle);
	const value = draft ?? title;

	function commit() {
		const wasCancelled = cancelled.current;
		cancelled.current = false;
		const next = draft;
		setDraft(null);
		if (!wasCancelled && next !== null) onRename(next);
	}

	return (
		<header className="deck-bar">
			<div className="min-w-0">
				<h1 id="deck-name" className="deck-title min-w-0">
					<span id="deck-name-text" className="deck-name-text block truncate" hidden={editable}>
						{title}
					</span>
					<span id="deck-name-field" className="deck-name-field" data-value={value} hidden={!editable}>
						<input
							id="deck-name-input"
							className="deck-name-input"
							type="text"
							aria-label="Deck name"
							title="Rename deck (Enter saves, Esc cancels)"
							maxLength={80}
							autoComplete="off"
							spellCheck={false}
							value={value}
							onFocus={() => {
								cancelled.current = false;
								setDraft(value);
							}}
							onChange={(e) => setDraft(e.target.value)}
							onKeyDown={(e) => {
								if (e.nativeEvent.isComposing) return; // an IME's Enter confirms the composition
								if (e.key === 'Enter') {
									e.preventDefault();
									e.currentTarget.blur();
								} else if (e.key === 'Escape') {
									e.preventDefault();
									cancelled.current = true;
									e.currentTarget.blur();
								}
							}}
							onBlur={commit}
						/>
					</span>
				</h1>
				{!open && fallbackMeta && (
					<p id="deck-meta" className="deck-meta">
						{fallbackMeta}
					</p>
				)}
			</div>
			<div id="deck-actions" hidden={!open} className="flex flex-wrap items-center gap-1.5">
				<div className="verdict-wrap" tabIndex={legality ? 0 : undefined} aria-describedby={legality ? 'deck-legality' : undefined}>
					<VerdictBadge id="deck-verdict" kind="verdict" legal={legal} />
					{legality}
				</div>
				<CopyButton id="deck-copy-list" label="Copy decklist" done="List copied ✓" onCopy={onCopyList} />
				<CopyButton id="deck-share" label="Copy deck link" done="Link copied ✓" hidden={shared} onCopy={onShare} />
				<button id="deck-save-shared" type="button" hidden={!shared} className="btn" data-variant="primary" onClick={onSaveShared}>
					Save as my deck
				</button>
				<a href="/decks" className="btn" data-variant="ghost" aria-label="All decks">
					<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
						<path d="M7.5 2.5 4 6l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					<span className="max-sm:hidden">All decks</span>
				</a>
			</div>
		</header>
	);
}
