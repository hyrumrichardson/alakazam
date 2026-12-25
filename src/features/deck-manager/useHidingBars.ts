// Scrolling down a column hides the site header and the deck bar and gives
// their room to the columns; the pointer at the top edge lays them over the
// page until it leaves them (deck-manager spec, "The bars make room"). The
// state is an attribute on the body, not React state: the header is another
// island, and nothing here needs to render again.
//
//   data-bars="hidden"   out of the way        data-bars="over"   laid over
import { useEffect, type RefObject } from 'react';

/** How close to the window's top edge the pointer calls the bars (px). */
const EDGE = 14;
/** How far under the bars it may stray before they go again. */
const SLACK = 12;
/** A scroll counts as the reader's own this long after their last input (ms):
 *  a filter change also scrolls its list, and must not move the page. */
const OWN_SCROLL = 400;
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
const COLUMN = '.scroll-column';

export function useHidingBars(appRef: RefObject<HTMLElement | null>, enabled: boolean): void {
	useEffect(() => {
		const app = appRef.current;
		const body = document.body;
		if (!app || !enabled) return;
		const bars = () => [...document.querySelectorAll<HTMLElement>('.site-header, .deck-bar')];
		const last = new WeakMap<Element, number>();
		let ownUntil = 0;
		let touch = false;

		const measure = () => {
			const [header, bar] = bars();
			body.style.setProperty('--header-height', `${header?.offsetHeight ?? 0}px`);
			body.style.setProperty('--deck-bar-height', `${bar?.offsetHeight ?? 0}px`);
		};
		const show = () => delete body.dataset.bars;
		const hide = () => {
			measure();
			body.dataset.bars = 'hidden';
		};
		const layOver = (over: boolean) => {
			if (body.dataset.bars) body.dataset.bars = over ? 'over' : 'hidden';
		};

		const own = (event: Event) => {
			if (event instanceof KeyboardEvent && (!SCROLL_KEYS.has(event.key) || (event.target as Element).matches('input, select, textarea'))) return;
			// pressing a button is not scrolling, even one that scrolls its column (the deck's tabs)
			if ((event.type === 'pointerdown' || (event instanceof KeyboardEvent && event.key === ' ')) && (event.target as Element).closest('button')) return;
			touch = event.type === 'touchmove';
			ownUntil = performance.now() + OWN_SCROLL;
			// already at the top, so no scroll will follow
			if (event instanceof WheelEvent && event.deltaY < 0 && (event.target as Element).closest(COLUMN)?.scrollTop === 0) show();
		};
		const onScroll = (event: Event) => {
			const column = event.target as Element;
			if (!column.matches?.(COLUMN)) return;
			const top = column.scrollTop;
			const down = top > (last.get(column) ?? 0);
			last.set(column, top);
			const now = performance.now();
			if (now > ownUntil) return;
			ownUntil = now + OWN_SCROLL; // a fling goes on after the last input
			if (top <= 0) return void show();
			if (body.dataset.bars) {
				if (touch) layOver(!down); // no pointer to call them with
				return;
			}
			// a short list would no longer scroll in the taller column, and an open
			// dropdown is placed by its button, which is about to move
			const room = bars().reduce((sum, el) => sum + el.offsetHeight, 100);
			if (down && column.scrollHeight - column.clientHeight > room && !document.querySelector(':popover-open')) hide();
		};
		const onPointer = (event: MouseEvent) => {
			if (!body.dataset.bars || event.buttons) return;
			if (event.clientY <= EDGE) layOver(true);
			else if (body.dataset.bars === 'over' && !(event.target as Element).closest?.('.site-header, .deck-bar')) {
				layOver(event.clientY < Math.max(...bars().map((el) => el.getBoundingClientRect().bottom)) + SLACK);
			}
		};

		const ownEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
		for (const type of ownEvents) app.addEventListener(type, own, { passive: true });
		app.addEventListener('scroll', onScroll, { capture: true, passive: true });
		document.addEventListener('mousemove', onPointer);
		// a quick move up can leave the window without a stop at the edge
		document.documentElement.addEventListener('mouseleave', onPointer);
		window.addEventListener('resize', measure);
		return () => {
			window.removeEventListener('resize', measure);
			for (const type of ownEvents) app.removeEventListener(type, own);
			app.removeEventListener('scroll', onScroll, { capture: true });
			document.removeEventListener('mousemove', onPointer);
			document.documentElement.removeEventListener('mouseleave', onPointer);
			show();
		};
	}, [appRef, enabled]);
}
