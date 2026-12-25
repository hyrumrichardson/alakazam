// Which of the two working columns shows on a large screen (deck-manager spec,
// "Either column can be hidden"). Below lg the panes already take turns, so the
// switch is not shown there.
export type PaneLayout = 'cards' | 'both' | 'deck';

const CHOICES: Array<[PaneLayout, string]> = [
	['cards', 'Cards only'],
	['both', 'Both'],
	['deck', 'Deck only'],
];

export function PaneSwitch({ layout, onChange }: { layout: PaneLayout; onChange(layout: PaneLayout): void }) {
	return (
		<div id="deck-panes" role="group" aria-label="Visible panels" className="mr-2 hidden items-center gap-1.5 lg:flex">
			{CHOICES.map(([value, label]) => (
				<button key={value} type="button" className="pill" aria-pressed={value === layout} onClick={() => onChange(value)}>
					{label}
				</button>
			))}
		</div>
	);
}
