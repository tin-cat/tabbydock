import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	addTab, allPanes, allTabs, canFold, closeMain, emptyLayout, findTab, focusedTab, foldPane, foldsOf, foldTowards, hasEdge, mainTab, moveTab, moveTowards, narrowed, panesAt, removeTab, resetLayout, resizeParts, resizeSide,
	showTab, unfoldAll, SIDE_NAMES, SIDES, partsOf, type AreaName, type Layout, type MoveTarget, type Pane, type Part, type SideName,
} from '../../src/layout.ts';

/** Two columns in the main area, [a, b, c] showing b and [d], and one at the bottom, [e, f] showing f; b worked in */
function sample(): Layout {
	return {
		main: { columns: [{ id: 1, tabs: ['a', 'b', 'c'], shown: 'b', size: 1 }, { id: 2, tabs: ['d'], shown: 'd', size: 1 }] },
		sides: [{ id: 1, side: 'bottom', columns: [{ id: 3, tabs: ['e', 'f'], shown: 'f', size: 1 }], size: 300, edge: false }],
		sizes: { left: 420, top: 240, right: 420, bottom: 300 },
		mainPane: 1,
		focusedPane: 1,
	};
}

const strips = (layout: Layout, area: AreaName): string[] => panesAt(layout, area).map(pane => pane.tabs.join(''));
/** Parts as they stand: columns with | between them, rows with /, and what is divided within another in brackets */
const written = (parts: Part[], between = '|'): string => parts.map(part => {
	const divided = partsOf(part);
	return divided ? '(' + written(divided.parts, divided.way === 'rows' ? '/' : '|') + ')' : (part as Pane).tabs.join('');
}).join(between);
const main = (layout: Layout): string => written(layout.main.columns);
/** The areas at the sides, the outermost first */
const around = (layout: Layout): string[] => layout.sides.map(({ side, columns }) => side + ' ' + written(columns));

/** What must hold of any layout, whatever was done to it */
function assertSound(layout: Layout, tabs: string[]): void {
	assert.deepEqual(allTabs(layout).sort(), [...tabs].sort(), 'every tab is in one place');
	const ids: number[] = [];
	const check = (parts: Part[], way: string): void => parts.forEach(part => {
		ids.push(part.id);
		assert.ok(part.size > 0);
		const divided = partsOf(part);
		if (divided) {
			assert.ok(divided.parts.length > 1, 'what is divided has two parts or more');
			assert.notEqual(divided.way, way, 'and not the way of those around it');
			check(divided.parts, divided.way);
		}
	});
	[layout.main, ...layout.sides].forEach(area => check(area.columns, 'columns'));
	assert.equal(new Set(ids).size, ids.length, 'no two parts share an id');
	assert.ok(allPanes(layout).every(pane => pane.tabs.includes(pane.shown)), 'a pane shows one of its tabs');
	assert.equal(layout.mainPane !== null, layout.main.columns.length > 0);
	assert.ok(layout.mainPane === null || panesAt(layout, 'main').some(pane => pane.id === layout.mainPane));
	assert.equal(new Set(layout.sides.map(area => area.id)).size, layout.sides.length, 'no two areas share an id');
	assert.ok(layout.sides.every(area => area.columns.length), 'an area is there while it has a column');
	const isAnythingOnScreen = allPanes(layout).some(pane => !pane.folded);
	assert.ok(isAnythingOnScreen || !layout.main.columns.length, 'something fills the shell');
	assert.equal(focusedTab(layout) !== null, isAnythingOnScreen, 'a column on screen is worked in');
	assert.ok(!allPanes(layout).some(pane => pane.folded && pane.id === layout.focusedPane), 'what is folded is not worked in');
}

describe('adding a tab', () => {
	it('makes the column of an empty area, shown even when asked for behind', () => {
		const layout = addTab(emptyLayout(), 'a', { background: true });
		assert.equal(mainTab(layout), 'a');
		assertSound(layout, ['a']);
	});

	it('goes to the end of the column last worked in, in front unless asked behind', () => {
		assert.deepEqual(strips(addTab(sample(), 'x'), 'main'), ['abcx', 'd']);
		assert.equal(mainTab(addTab(sample(), 'x')), 'x');
		assert.equal(mainTab(addTab(sample(), 'x', { background: true })), 'b');
	});

	it('goes to the column or the area named, and to the area when the column is gone', () => {
		assert.deepEqual(strips(addTab(sample(), 'x', { pane: 2 }), 'main'), ['abc', 'dx']);
		assert.deepEqual(strips(addTab(sample(), 'x', { area: 'bottom' }), 'bottom'), ['efx']);
		assert.deepEqual(strips(addTab(sample(), 'x', { pane: 9, area: 'right' }), 'right'), ['x']);
	});

	it('works in the side area it was added to, the main tab staying the main area\'s', () => {
		const layout = addTab(sample(), 'x', { area: 'right' });
		assert.equal(focusedTab(layout), 'x');
		assert.equal(mainTab(layout), 'b');
	});
});

describe('removing a tab', () => {
	it('shows the tab that took its place, the last one when it was the last, and keeps another that was shown', () => {
		assert.equal(mainTab(removeTab(sample(), 'b')), 'c');
		assert.equal(mainTab(removeTab(showTab(sample(), 'c'), 'c')), 'b');
		assert.equal(mainTab(removeTab(sample(), 'a')), 'b');
	});

	it('removes a column left empty and hands the work to the one that took its place', () => {
		const layout = removeTab(showTab(sample(), 'd'), 'd');
		assert.deepEqual(strips(layout, 'main'), ['abc']);
		assert.equal(focusedTab(layout), 'b');
		assertSound(layout, ['a', 'b', 'c', 'e', 'f']);
	});

	it('leaves an empty main area with no main tab, the bottom one worked in', () => {
		const layout = ['a', 'b', 'c', 'd'].reduce(removeTab, sample());
		assert.equal(mainTab(layout), null);
		assert.equal(focusedTab(layout), 'f');
		assertSound(layout, ['e', 'f']);
	});
});

describe('moving a tab', () => {
	it('changes its place in its strip, the places counted before it moved', () => {
		const at = (tab: string, index: number): string => strips(moveTab(sample(), tab, { kind: 'strip', pane: 1, index }), 'main')[0]!;
		assert.equal(at('a', 3), 'bca');
		assert.equal(at('c', 0), 'cab');
		assert.equal(at('b', 1), 'abc');
		assert.equal(at('b', 2), 'abc');
		assert.equal(at('a', 99), 'bca');
	});

	it('goes into another strip at the place named, shown there', () => {
		const layout = moveTab(sample(), 'b', { kind: 'strip', pane: 3, index: 1 });
		assert.deepEqual([strips(layout, 'main'), strips(layout, 'bottom')], [['ac', 'd'], ['ebf']]);
		assert.equal(focusedTab(layout), 'b');
		assert.equal(mainTab(layout), 'c');
	});

	it('opens a column beside another, the two sharing its width', () => {
		const right = moveTab(sample(), 'b', { kind: 'split', pane: 1, side: 'right' });
		assert.deepEqual(strips(right, 'main'), ['ac', 'b', 'd']);
		assert.deepEqual(right.main.columns.map(column => column.size), [0.5, 0.5, 1]);
		assert.deepEqual(strips(moveTab(sample(), 'e', { kind: 'split', pane: 2, side: 'left' }), 'main'), ['abc', 'e', 'd']);
	});

	it('divides a pane in two, any way and within what is divided already, the two sharing its room', () => {
		const split = (layout: Layout, tab: string, pane: number, side: SideName) => moveTab(layout, tab, { kind: 'split', pane, side });
		const below = split(sample(), 'b', 1, 'bottom');
		assert.deepEqual([main(below), below.main.columns.map(part => part.size), focusedTab(below)], ['(ac/b)|d', [1, 1], 'b']);
		assert.equal(main(split(sample(), 'd', 1, 'top')), '(d/abc)');
		assert.deepEqual(around(split(sample(), 'a', 3, 'top')), ['bottom (a/ef)']);
		// A row is divided in columns, and one of those in rows, with nothing else touched
		const within = split(below, 'a', 4, 'right');
		assert.equal(main(within), '(c/(b|a))|d');
		const deeper = split(within, 'd', findTab(within, 'a')!.pane.id, 'top');
		assert.equal(main(deeper), '(c/(b|(d/a)))');
		assertSound(deeper, ['a', 'b', 'c', 'd', 'e', 'f']);
		// By its only tab it is not divided
		assert.deepEqual(split(below, 'b', 4, 'right'), below);
	});

	it('joins again what is left with one part, and with those around it when they stand the same way', () => {
		const pane = (id: number, tab: string, size = 1): Pane => ({ id, tabs: [tab], shown: tab, size });
		const layout: Layout = { ...sample(), main: { columns: [pane(1, 'a', 2), { id: 2, size: 4, rows: [pane(4, 'b'), { id: 5, size: 1, columns: [pane(6, 'c', 3), pane(7, 'd')] }] }] }, mainPane: 4, focusedPane: 4 };
		assert.equal(main(layout), 'a|(b/(c|d))');
		const joined = removeTab(layout, 'b');
		assert.deepEqual([main(joined), joined.main.columns.map(part => part.size), focusedTab(joined)], ['a|c|d', [2, 3, 1], 'c']);
		assert.equal(main(removeTab(layout, 'd')), 'a|(b/c)');
	});

	it('opens a pane in the gap between two rows', () => {
		const below = moveTab(sample(), 'b', { kind: 'split', pane: 1, side: 'bottom' });
		const three = moveTab(resizeParts(below, 4, 3, 1), 'd', { kind: 'before', part: 4 });
		assert.deepEqual([main(three), partsOf(three.main.columns[0]!)!.parts.map(part => part.size)], ['(ac/d/b)', [3, 2, 1]]);
		assert.deepEqual([moveTab(three, 'd', { kind: 'before', part: 4 }), moveTab(three, 'b', { kind: 'before', part: 4 })], [three, three]);
		const closed = removeTab(three, 'd');
		assert.deepEqual([main(closed), focusedTab(closed)], ['(ac/b)', 'b']);
	});

	it('goes to an area, opening it when it is folded', () => {
		const layout = moveTab(foldPane(sample(), 3), 'd', { kind: 'area', area: 'bottom' });
		assert.deepEqual(strips(layout, 'bottom'), ['efd']);
		assert.ok(allPanes(layout).every(pane => !pane.folded));
	});

	it('goes to an edge of the shell in an area of its own, outside all that were there, however many', () => {
		const edge = (layout: Layout, tab: string, side: SideName) => moveTab(layout, tab, { kind: 'edge', side });
		const right = edge(sample(), 'b', 'right');
		assert.deepEqual(around(right), ['right b', 'bottom ef']);
		const bottom = edge(edge(right, 'a', 'bottom'), 'c', 'bottom');
		assert.deepEqual(around(bottom), ['bottom c', 'bottom a', 'right b', 'bottom ef']);
		// They are read as they lie: from the left and from the top
		assert.deepEqual(strips(bottom, 'bottom'), ['ef', 'a', 'c']);
		assert.deepEqual(strips(edge(edge(sample(), 'a', 'left'), 'b', 'left'), 'left'), ['b', 'a']);
		// One tab of several leaves the others, and the only one takes its area along
		assert.deepEqual(around(edge(sample(), 'e', 'bottom')), ['bottom e', 'bottom f']);
		assert.deepEqual(around(edge(bottom, 'a', 'bottom')), ['bottom a', 'bottom c', 'right b', 'bottom ef']);
		// With the edge to itself it goes nowhere
		assert.deepEqual([hasEdge(bottom, 'c', 'bottom'), hasEdge(bottom, 'a', 'bottom'), hasEdge(bottom, 'b', 'right')], [true, false, false]);
		assert.deepEqual(edge(bottom, 'c', 'bottom'), bottom);
	});

	it('goes to the innermost area of a side, and one that opens there stays inside those taken to an edge', () => {
		const two = moveTab(sample(), 'b', { kind: 'edge', side: 'bottom' });
		assert.deepEqual(around(addTab(two, 'x', { area: 'bottom' })), ['bottom b', 'bottom efx']);
		assert.deepEqual(around(addTab(sample(), 'x', { area: 'right' })), ['bottom ef', 'right x']);
		const right = removeTab(removeTab(moveTab(sample(), 'b', { kind: 'edge', side: 'right' }), 'e'), 'f');
		assert.deepEqual(around(addTab(addTab(right, 'x', { area: 'left' }), 'y', { area: 'bottom' })), ['right b', 'bottom y', 'left x']);
	});

	it('opens a column in the gap between two, as wide as they are on average', () => {
		const before = (tab: string, part: number, layout = sample()) => moveTab(layout, tab, { kind: 'before', part });
		const opened = before('b', 2, resizeParts(sample(), 2, 3, 1));
		assert.deepEqual([strips(opened, 'main'), opened.main.columns.map(column => column.size)], [['ac', 'b', 'd'], [3, 2, 1]]);
		assert.equal(focusedTab(opened), 'b');
		// Alone at a side of the gap it is there already; from further along it goes there
		assert.deepEqual([before('d', 2), before('b', 2, opened)], [sample(), opened]);
		assert.deepEqual(strips(before('d', opened.main.columns[1]!.id, opened), 'main'), ['ac', 'd', 'b']);
	});

	it('opens an area in the gap between one at a side and what is inside it', () => {
		const inside = (layout: Layout, tab: string, area: number) => moveTab(layout, tab, { kind: 'inside', area });
		const right = addTab(sample(), 'x', { area: 'right' });
		const rows = inside(right, 'a', 1);
		assert.deepEqual(around(rows), ['bottom ef', 'bottom a', 'right x']);
		assert.deepEqual(around(inside(rows, 'b', 2)), ['bottom ef', 'bottom a', 'right x', 'right b']);
		// The gaps of its own area lead nowhere; the outer of two goes inside the other
		const [outer, inner] = rows.sides;
		assert.deepEqual([inside(rows, 'a', outer!.id), inside(rows, 'a', inner!.id)], [rows, rows]);
		const two = moveTab(rows, 'a', { kind: 'edge', side: 'bottom' });
		assert.deepEqual([around(two), around(inside(two, 'a', outer!.id))], [['bottom a', 'bottom ef', 'right x'], ['bottom ef', 'bottom a', 'right x']]);
		// What opens later stays inside an edge that was taken
		assert.deepEqual(around(addTab(inside(two, 'b', two.sides[0]!.id), 'y', { area: 'top' })), ['bottom a', 'bottom b', 'bottom ef', 'top y', 'right x']);
	});

	it('changes nothing for a column that is gone, a column split by its only tab, or the area it is in', () => {
		for (const [tab, target] of [
			['d', { kind: 'split', pane: 2, side: 'right' }], ['d', { kind: 'strip', pane: 9, index: 0 }], ['e', { kind: 'area', area: 'bottom' }], ['none', { kind: 'area', area: 'main' }],
		] as [string, MoveTarget][])
			assert.deepEqual(moveTab(sample(), tab, target), sample());
	});

	it('never loses or repeats a tab, and leaves the layout it was given as it was', () => {
		const targets: MoveTarget[] = [
			...[1, 2, 3].flatMap(pane => [0, 1, 9].map(index => ({ kind: 'strip', pane, index }) as const)),
			...[1, 2, 3].flatMap(pane => SIDE_NAMES.map(side => ({ kind: 'split', pane, side }) as const)),
			...(['main', 'right', 'bottom'] as const).map(area => ({ kind: 'area', area }) as const),
			...SIDE_NAMES.map(side => ({ kind: 'edge', side }) as const),
			...[1, 2, 3, 5, 9].map(part => ({ kind: 'before', part }) as const),
			...[1, 2, 9].map(area => ({ kind: 'inside', area }) as const),
		];
		const all = ['a', 'b', 'c', 'd', 'e', 'f'];
		const divided = moveTab(moveTab(sample(), 'b', { kind: 'split', pane: 1, side: 'bottom' }), 'a', { kind: 'split', pane: 4, side: 'right' });
		for (const start of [sample(), foldPane(sample(), 3), foldPane(foldPane(sample(), 1), 2), foldPane(divided, 2), showTab(sample(), 'f'), divided])
			for (const tab of all)
				for (const target of targets) {
					const before = structuredClone(start);
					const moved = moveTab(start, tab, target);
					assert.deepEqual(start, before);
					assertSound(moved, all);
					// And once more from there, since a move from a layout just moved is what a person does
					for (const again of targets)
						assertSound(moveTab(moved, 'd', again), all);
				}
	});
});

it('an empty main area that is closed gives its place to the area next to it, and one with a tab stays', () => {
	const right = moveTab(['a', 'c', 'd'].reduce(removeTab, sample()), 'b', { kind: 'area', area: 'right' });
	const closed = closeMain(right);
	assert.deepEqual([strips(closed, 'main'), around(closed), mainTab(closed)], [['b'], ['bottom ef'], 'b']);
	assertSound(closed, ['b', 'e', 'f']);
	assert.deepEqual(closeMain(sample()), sample());
	assert.deepEqual(closeMain(emptyLayout()), emptyLayout());
});

describe('the sizes and the fold', () => {
	it('keeps the areas above their least and refuses shares that are none', () => {
		assert.equal(resizeSide(sample(), 1, 3).sides[0]!.size, SIDES.bottom.least);
		assert.deepEqual(resizeSide(sample(), 9, 500), sample());
		assert.deepEqual(resizeParts(sample(), 2, 3, 1).main.columns.map(column => column.size), [3, 1]);
		assert.deepEqual(resizeParts(sample(), 2, 0, 1), sample());
		assert.deepEqual(resizeParts(sample(), 1, 1, 1), sample());
	});

	it('opens an area as big as the last one at its side was left, and leaves the others as they are', () => {
		const layout = moveTab(resizeSide(sample(), 1, 180), 'a', { kind: 'edge', side: 'bottom' });
		assert.deepEqual(layout.sides.map(area => area.size), [180, 180]);
		assert.deepEqual(resizeSide(layout, 2, 200).sides.map(area => area.size), [200, 180]);
		const emptied = ['e', 'f', 'a'].reduce(removeTab, layout);
		assert.deepEqual([emptied.sides, addTab(emptied, 'x', { area: 'bottom' }).sides[0]!.size], [[], 180]);
	});

	const foldAll = (layout: Layout, ...ids: number[]): Layout => ids.reduce(foldPane, layout);
	const directions = (layout: Layout, ...ids: number[]) => ids.map(id => foldsOf(layout).parts.get(id) ?? null);

	it('hands the work to what is open when a part is folded, and opens it to show a tab of it', () => {
		const folded = foldPane(showTab(sample(), 'e'), 3);
		assert.equal(focusedTab(folded), 'b');
		assert.equal(focusedTab(foldPane(sample(), 1)), 'd');
		assertSound(showTab(folded, 'e'), ['a', 'b', 'c', 'd', 'e', 'f']);
		assert.ok(allPanes(showTab(folded, 'e')).every(pane => !pane.folded));
		assert.ok(allPanes(unfoldAll(foldAll(sample(), 1, 3))).every(pane => !pane.folded));
	});

	it('always leaves something open, and opens what is left when the last that was goes', () => {
		const one = foldAll(sample(), 1, 2);
		assert.deepEqual([canFold(one, 3), foldTowards(one, 3), foldPane(one, 3)], [false, null, one]);
		const left = removeTab(removeTab(one, 'e'), 'f');
		assertSound(left, ['a', 'b', 'c', 'd']);
		assert.equal(canFold(addTab(emptyLayout(), 'a'), 1), false);
	});

	it('folds a column to its side and a row up or down, and those of one part together when all are', () => {
		assert.deepEqual([1, 2, 3].map(id => foldTowards(sample(), id)), ['left', 'right', 'down']);
		assert.deepEqual(directions(foldPane(sample(), 1), 1, 2), ['left', null]);
		// Two rows in the first column: one is folded up, and both, to the left
		const rows = moveTab(sample(), 'a', { kind: 'split', pane: 1, side: 'bottom' });
		const [upper, lower] = [findTab(rows, 'b')!.pane.id, findTab(rows, 'a')!.pane.id];
		assert.deepEqual(directions(foldPane(rows, upper), upper, lower), ['up', null]);
		assert.deepEqual(directions(foldAll(rows, upper, lower), upper, lower), ['left', 'left']);
	});

	it('gives the room of the main area to the first at a side that is open, away from which it is folded', () => {
		const main = foldsOf(foldAll(sample(), 1, 2));
		assert.deepEqual([main.main, main.filler?.side, main.parts.get(1), main.parts.get(2)], ['up', 'bottom', 'up', 'up']);
		// The area inside that one goes with the main one
		const inner = foldAll(moveTab(sample(), 'b', { kind: 'inside', area: 1 }), 1, 2, 4);
		const side = moveTab(sample(), 'd', { kind: 'area', area: 'right' });
		const folded = foldsOf(foldAll(side, 1, 3));
		assertSound(inner, ['a', 'b', 'c', 'd', 'e', 'f']);
		assert.deepEqual([side.sides.map(each => each.side), folded.main, folded.filler?.side, [...folded.sides.values()]], [['bottom', 'right'], 'left', 'right', ['down']]);
		const together = foldsOf(foldAll(side, 1, findTab(side, 'd')!.pane.id));
		assert.deepEqual([together.main, together.filler?.side, [...together.sides.values()]], ['up', 'bottom', ['up']]);
	});
});

it('a reset puts every tab in one column in the order they stood, the one worked in shown', () => {
	const layout = resetLayout(showTab(sample(), 'e'));
	assert.deepEqual(strips(layout, 'main'), ['abcdef']);
	assert.equal(mainTab(layout), 'e');
	assert.equal(findTab(layout, 'f')?.area, 'main');
	assertSound(resetLayout(emptyLayout()), []);
});

describe('one step in a direction', () => {
	const step = (layout: Layout, tab: string, direction: 'left' | 'right' | 'up' | 'down') => {
		const target = moveTowards(layout, tab, direction);
		return target && findTab(moveTab(layout, tab, target), tab);
	};

	it('goes along the columns, over to the right area and back, down and up', () => {
		assert.equal(step(sample(), 'b', 'right')?.pane.id, 2);
		assert.equal(step(sample(), 'd', 'left')?.pane.id, 1);
		assert.equal(step(sample(), 'd', 'right')?.area, 'right');
		const crossed = moveTab(sample(), 'b', { kind: 'area', area: 'right' });
		assert.equal(step(crossed, 'b', 'left')?.pane.id, 2);
		assert.equal(step(sample(), 'b', 'down')?.area, 'bottom');
		assert.equal(step(sample(), 'f', 'up')?.area, 'main');
	});

	it('goes along the rows of a column before it leaves the area', () => {
		const below = moveTab(sample(), 'b', { kind: 'split', pane: 1, side: 'bottom' });
		assert.equal(step(below, 'a', 'down')?.pane.id, 4);
		assert.equal(step(below, 'b', 'down')?.area, 'bottom');
		assert.equal(step(below, 'c', 'up')?.area, 'top');
		assert.equal(step(below, 'b', 'right')?.pane.id, 2);
		// From beside, what is divided is met at its first row, and in columns at the nearest
		assert.equal(step(below, 'd', 'left')?.pane.id, 1);
		const within = moveTab(below, 'a', { kind: 'split', pane: 4, side: 'right' });
		assert.equal(step(within, 'b', 'right')?.pane.id, findTab(within, 'a')!.pane.id);
		assert.equal(step(within, 'a', 'right')?.pane.id, 2);
		assert.equal(step(within, 'a', 'up')?.pane.id, 1);
	});

	it('goes to the areas on the left and above, and back', () => {
		for (const [way, back, side] of [['left', 'right', 'left'], ['up', 'down', 'top']] as const) {
			assert.equal(step(sample(), 'a', way)?.area, side);
			const there = moveTab(sample(), 'a', { kind: 'area', area: side });
			assert.equal(step(there, 'a', back)?.area, 'main');
			assert.equal(moveTowards(there, 'a', way) === null, hasEdge(there, 'a', side));
		}
	});

	it('goes from an area to the next one out, then to one of its own along the edge, and back', () => {
		const right = moveTab(sample(), 'b', { kind: 'area', area: 'right' });
		assert.deepEqual(moveTowards(right, 'b', 'right'), { kind: 'edge', side: 'right' });
		assert.equal(moveTowards(moveTab(right, 'b', { kind: 'edge', side: 'right' }), 'b', 'right'), null);

		const rows = moveTab(moveTab(sample(), 'a', { kind: 'edge', side: 'bottom' }), 'b', { kind: 'strip', pane: 4, index: 1 });
		assert.deepEqual(around(rows), ['bottom ab', 'bottom ef']);
		assert.deepEqual(moveTowards(rows, 'f', 'down'), { kind: 'strip', pane: 4, index: 2 });
		assert.deepEqual(moveTowards(rows, 'b', 'down'), { kind: 'edge', side: 'bottom' });
		assert.deepEqual(moveTowards(rows, 'b', 'up'), { kind: 'strip', pane: 3, index: 2 });
		assert.deepEqual(moveTowards(rows, 'f', 'up'), { kind: 'area', area: 'main' });
	});

	it('goes nowhere sideways from above or below', () => {
		assert.equal(moveTowards(sample(), 'f', 'right'), null);
	});
});

it('a narrow screen has every tab in one strip, the one worked in shown, and the layout stays as it was', () => {
	const layout = showTab(sample(), 'd');
	const before = structuredClone(layout);
	const narrow = narrowed(layout);
	assert.deepEqual([strips(narrow, 'main'), strips(narrow, 'bottom')], [['abcdef'], []]);
	assert.equal(focusedTab(narrow), 'd');
	assert.deepEqual(strips(narrowed(emptyLayout()), 'main'), []);
	assert.deepEqual(layout, before);
});
