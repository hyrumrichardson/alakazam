// Which of the two working columns shows on a large screen (deck-manager spec,
// "Either column can be hidden"): three small buttons in a row laid over the
// top edge of the frames, where their corners meet, so they take no room of
// their own. Each is a picture of the layout it gives. Below lg the panes already take
// turns, so the switch is not shown there.
export type PaneLayout = 'cards' | 'both' | 'deck';

/** The shaded part of a 16 x 12 window: [x, width], one per visible panel. */
const CHOICES: Array<[PaneLayout, string, Array<[number, number]>]> = [
	['cards', 'Cards only', [[1.5, 8.5]]],
	['both', 'Both', [[1.5, 6], [8.5, 6]]],
	['deck', 'Deck only', [[6, 8.5]]],
];

export function PaneSwitch({ layout, onChange }: { layout: PaneLayout; onChange(layout: PaneLayout): void }) {
	return (
		<div id="deck-panes" role="group" aria-label="Visible panels" className="relative z-10 hidden h-0 justify-center lg:flex">
			<div className="-mt-2 flex h-7 gap-0.5 rounded-lg border border-bark-300/45 bg-slate-900 p-0.5">
				{CHOICES.map(([value, label, panels]) => (
					<button
						key={value}
						type="button"
						className="grid w-7 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100 aria-pressed:bg-slate-800 aria-pressed:text-amber-300"
						aria-label={label}
						title={label}
						aria-pressed={value === layout}
						onClick={() => onChange(value)}
					>
						<svg width="18" height="14" viewBox="-1 -1 18 14" aria-hidden="true">
							<rect x="0" y="0" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" />
							{panels.map(([x, width]) => (
								<rect key={x} x={x} y="1.5" width={width} height="9" rx="0.75" fill="currentColor" />
							))}
					</svg>
				</button>
			))}
			</div>
		</div>
	);
}
