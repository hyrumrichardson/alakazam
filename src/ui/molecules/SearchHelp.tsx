// The note under a card search: which terms were left out, and a button that
// opens the list of search terms (a native popover, centered in the window).
import { SEARCH_HELP } from '../../domain/card-search.ts';

export function SearchHelp({ id, ignored }: { id: string; ignored: string[] }) {
	return (
		<>
			{ignored.length > 0 && (
				<span role="status" className="text-xs text-amber-300">
					Ignored: {ignored.join(' ')}
				</span>
			)}
			<button type="button" popoverTarget={id} className="shrink-0 text-xs text-slate-400 underline underline-offset-2 hover:text-amber-300">
				Search syntax
			</button>
			<div
				id={id}
				popover="auto"
				role="dialog"
				aria-label="Search syntax"
				className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-100 shadow-2xl backdrop:bg-black/60"
			>
				<h2 className="text-base font-semibold">Search syntax</h2>
				<dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
					{SEARCH_HELP.map(([example, meaning]) => (
						<div key={example} className="contents">
							<dt className="font-mono text-[0.8125rem] whitespace-pre-wrap text-amber-300">{example}</dt>
							<dd className="text-slate-400">{meaning}</dd>
						</div>
					))}
				</dl>
				<p className="mt-3 text-slate-400">Numbers and rarity take : = != &lt; &gt; &lt;= &gt;=. Plain words match the name or text; quote a phrase to keep it together.</p>
			</div>
		</>
	);
}
