// The printed labels (island, client:load; battlebox spec): US Letter sheets at
// real size with cut lines, 4 x 2 cells of 5 x 12 cm. A deck takes one cell, or
// two side by side when its key cards and tips are printed too.
import { useState, type CSSProperties } from 'react';
import { encode } from 'uqr';
import { archetypeText, chunk, filledLines, groupDecks, labelHeading, labelOf, MAX_KEY_CARDS, MAX_RATING, MAX_TIPS, RATINGS, type BoxDeck } from '../../domain/battlebox.ts';
import { Button } from '../../ui/atoms/Button.tsx';
import { DomainEmblem } from '../../ui/atoms/DomainEmblem.tsx';
import { EmptyState } from '../../ui/molecules/EmptyState.tsx';
import styles from './Labels.module.css';
import { useBox, type Color, type GameData } from './useBox.ts';

const CELLS = 8;

/** One path of unit squares: prints sharp at any size. Null when the text does not fit a code. */
function qrPath(text: string): { size: number; path: string } | null {
	try {
		const { size, data } = encode(text, { ecc: 'M', border: 0 });
		return { size, path: data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('') };
	} catch {
		return null;
	}
}

function QrCode({ link }: { link: string }) {
	const code = link ? qrPath(link) : null;
	if (!code) return null;
	return (
		<svg className={styles.qr} viewBox={`0 0 ${code.size} ${code.size}`} role="img" aria-label={`QR code for ${link}`} shapeRendering="crispEdges">
			<path d={code.path} />
		</svg>
	);
}

function Label({ item, colors, wide }: { item: BoxDeck; colors: Color[]; wide: boolean }) {
	const label = labelOf(item.deck);
	const { name, title } = labelHeading(item.deck.name, item.legend);
	const rated = RATINGS.filter(([key]) => label.ratings[key]);
	const keyCards = filledLines(label.keyCards, MAX_KEY_CARDS);
	const tips = filledLines(label.tips, MAX_TIPS);
	// The longest word decides: it is what cannot wrap.
	const longest = Math.max(...name.split(/\s+/).map((word) => word.length), 1);
	return (
		<li className={styles.label} data-wide={wide || undefined} aria-label={item.deck.name}>
			<div className={styles.cell}>
				<div className={styles.top}>
					<p className={styles.name} style={{ '--name-size': `${Math.min(26, name.length > 12 ? 18 : 26, 190 / longest)}pt` } as CSSProperties}>
						{name}
					</p>
					<p className={styles.title}>{title}</p>
					<p className={styles.colors}>
						{colors
							.filter((c) => item.colors.includes(c.slug))
							.map((c) => (
								<DomainEmblem key={c.slug} src={c.icon} label={c.label} size={32} />
							))}
					</p>
					<p className={styles.archetype}>{archetypeText(label)}</p>
				</div>
				{rated.length > 0 && (
					<dl className={styles.ratings}>
						{rated.map(([key, text]) => {
							const stars = label.ratings[key] ?? 0;
							return (
								<div key={key}>
									<dt>{text}</dt>
									<dd role="img" aria-label={`${stars} of ${MAX_RATING}`}>
										{'★'.repeat(stars) + '☆'.repeat(MAX_RATING - stars)}
									</dd>
								</div>
							);
						})}
					</dl>
				)}
				<QrCode link={label.link.trim()} />
			</div>
			{wide && (
				<div className={styles.cell}>
					<div className={styles.top}>
						{keyCards.length > 0 && <p className={styles.panelTitle}>Key cards</p>}
						<ul className={styles.keyCards}>
							{keyCards.map((card, i) => (
								<li key={i}>{card}</li>
							))}
						</ul>
					</div>
					<div className={styles.tips}>
						{tips.length > 0 && <p className={styles.panelTitle}>Strategy tips</p>}
						<ol>
							{tips.map((tip, i) => (
								<li key={i}>{tip}</li>
							))}
						</ol>
					</div>
				</div>
			)}
		</li>
	);
}

export function LabelSheets(game: GameData) {
	const { loaded, box, inBox } = useBox(game);
	const [chosen, setChosen] = useState<boolean | null>(null);
	if (!loaded) return null;
	if (!box || inBox.length === 0) {
		return (
			<EmptyState className="mt-6" action={<Button href="/battleboxes">All battleboxes</Button>}>
				There are no labels to print: this battlebox is empty or no longer exists.
			</EmptyState>
		);
	}

	const wide = chosen ?? inBox.some(({ deck }) => labelOf(deck).keyCards.trim() || labelOf(deck).tips.trim());
	const decks = groupDecks(inBox, box.order, game.colors.map((c) => c.slug)).flatMap((group) => group.decks);
	const sheets = chunk(decks, wide ? CELLS / 2 : CELLS);
	return (
		<>
			<div className="no-print mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
				<p className="mr-auto text-sm text-slate-400">
					{box.name}: {decks.length} {decks.length === 1 ? 'label' : 'labels'} on {sheets.length} {sheets.length === 1 ? 'page' : 'pages'}. Print at 100% on Letter paper.
				</p>
				<label className="flex items-center gap-2 text-sm">
					<input type="checkbox" checked={Boolean(wide)} onChange={(e) => setChosen(e.target.checked)} />
					Key cards and tips
				</label>
				<Button href={`/battleboxes#b/${box.id}`}>Back to battlebox</Button>
				<Button variant="primary" onClick={() => window.print()}>
					Print
				</Button>
			</div>
			<div className={styles.preview}>
				{sheets.map((sheet, i) => (
					<ul key={i} className={styles.sheet} aria-label={`Page ${i + 1}`}>
						{sheet.map((item) => (
							<Label key={item.deck.id} item={item} colors={game.colors} wide={Boolean(wide)} />
						))}
					</ul>
				))}
			</div>
		</>
	);
}
