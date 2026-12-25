import { expect, it } from 'vitest';
import { MAX_SCALE, scaleForColumns } from './card-scale.ts';

/** How many columns `repeat(auto-fill, minmax(min(100%, size), 1fr))` makes. */
const columnsAt = (scale: number, width: number, gap: number, base: number) => Math.floor((width + gap) / (Math.min(width, scale * base) + gap));

it('gives the asked number of columns, also after a small change in width', () => {
	for (const width of [343, 656, 1120, 1380]) {
		for (let columns = 1; columns <= 9; columns += 1) {
			const scale = scaleForColumns(columns, width, 12, 144);
			for (const w of [width - 8, width, width + 8]) expect(columnsAt(scale, w, 12, 144)).toBe(columns);
		}
	}
});

it('has nothing larger than one column', () => {
	expect(scaleForColumns(0, 600, 12, 144)).toBe(MAX_SCALE);
});
