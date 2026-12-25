// One card in a deck section: the Legend as a big face, a battlefield as a
// landscape face, and every other card as a face. The copy count, between its minus and
// plus, sits at the top, between a card's cost and its might; the foot has remove.
// A shared deck shows the count alone. The Legend has one copy, so its foot is just
// the remove button; a rune's count is set by the ratio slider, so its foot
// is the remove button alone.
import { AREA_LABELS, type DeckArea } from '../../../domain/deck.ts';
import type { GridArt } from '../../../domain/grid-item.ts';
import { cardPageHref } from '../../../domain/deck-return.ts';
import { FaceArt, ICON_MINUS, ICON_PLUS, ICON_TRASH } from '../faces.tsx';

export interface SectionRowProps {
	section: DeckArea;
	slug: string;
	qty: number;
	name: string;
	art: GridArt | null | undefined;
	/** Shared decks are read-only: the count shows, the buttons do not. */
	shared: boolean;
	/** This page's address, so the card page can link back to this deck. */
	address: string;
	onChangeQty(delta: number, from: HTMLElement): void;
	onRemove(): void;
}

type RemoveProps = Pick<SectionRowProps, 'section' | 'slug' | 'name' | 'onRemove'>;
type CounterProps = Pick<SectionRowProps, 'section' | 'slug' | 'qty' | 'name' | 'shared' | 'onChangeQty'>;

function RemoveFoot({ section, slug, name, onRemove }: RemoveProps) {
	return (
		<div className="face-bar">
			<button type="button" data-section-row={section} data-slug={slug} data-qty="-1" data-remove="" className="stepper" aria-label={`Remove ${name} from ${AREA_LABELS[section]}`} onClick={onRemove}>
				{ICON_TRASH}
			</button>
		</div>
	);
}

function Counter({ section, slug, qty, name, shared, onChangeQty }: CounterProps) {
	return (
		<div className="count-bar">
			{!shared && (
				<button type="button" data-section-row={section} data-slug={slug} data-qty="-1" className="stepper" aria-label={`Remove copy of ${name}`} onClick={(e) => onChangeQty(-1, e.currentTarget)}>
					{ICON_MINUS}
				</button>
			)}
			<span className="count-chip">{qty}</span>
			{!shared && (
				<button type="button" data-section-row={section} data-slug={slug} data-qty="1" className="stepper" aria-label={`Add copy of ${name}`} onClick={(e) => onChangeQty(1, e.currentTarget)}>
					{ICON_PLUS}
				</button>
			)}
		</div>
	);
}

export function SectionRow({ section, slug, qty, name, art, shared, address, onChangeQty, onRemove }: SectionRowProps) {
	if (section === 'legend') {
		return (
			<li data-slug={slug} draggable={!shared} className="face relative aspect-[5/7] w-full">
				<a href={cardPageHref(slug, address)} aria-label={name} className="absolute inset-0">
					<FaceArt art={art} slug={slug} />
				</a>
				{!shared && <RemoveFoot section={section} slug={slug} name={name} onRemove={onRemove} />}
			</li>
		);
	}

	if (section === 'rune') {
		// The slider beside the runes sets their counts; the face shows the
		// count and can still drop a rune (one off the Legend's colors, say).
		return (
			<li data-slug={slug} draggable={false} className="face relative aspect-[5/7]">
				<span className="sr-only">{name}</span>
				<span className="absolute inset-0">
					<FaceArt art={art} slug={slug} />
				</span>
				<div className="count-bar">
					<span className="count-chip">{qty}</span>
				</div>
				{!shared && <RemoveFoot section={section} slug={slug} name={name} onRemove={onRemove} />}
			</li>
		);
	}

	const counter = (
		<>
			<Counter section={section} slug={slug} qty={qty} name={name} shared={shared} onChangeQty={onChangeQty} />
			{!shared && <RemoveFoot section={section} slug={slug} name={name} onRemove={onRemove} />}
		</>
	);

	if (section === 'battlefields') {
		return (
			<li data-slug={slug} draggable={!shared} data-landscape="" className="face relative aspect-[7/5] w-full">
				<span className="sr-only">{name}</span>
				<span className="absolute inset-0">
					<FaceArt art={art} slug={slug} landscape />
				</span>
				{counter}
			</li>
		);
	}

	return (
		<li data-slug={slug} draggable={!shared} className="face relative aspect-[5/7]">
			<span className="sr-only">{name}</span>
			<span className={shared ? 'absolute inset-0' : 'absolute inset-0 cursor-pointer'}>
				<FaceArt art={art} slug={slug} />
			</span>
			{counter}
		</li>
	);
}
