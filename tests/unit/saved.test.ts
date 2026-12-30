import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { currentDesktop, oneDesktop } from '../../src/desktops.ts';
import { allPanes, allTabs, focusedTab, mainTab, partsOf, type Layout, type Pane, type Part } from '../../src/layout.ts';
import { mergeSaved, readSaved, type SavedShell } from '../../src/saved.ts';

const site = { origin: 'https://app.test', scope: '/office/' };
const tab = (id: string, address = '/office/' + id) => ({ id, title: id, icon: null, single: null, history: [address], position: 0, scroll: [0, 0] as [number, number], attention: false });
const sample = (): SavedShell => ({
	version: 1,
	tabs: ['a', 'b', 'c', 'd', 'e'].map(id => tab(id)),
	desktops: oneDesktop({
		main: { columns: [{ id: 4, rows: [{ id: 5, tabs: ['a'], shown: 'a', size: 3 }, { id: 6, tabs: ['b'], shown: 'b', size: 1 }], size: 2 }, { id: 7, tabs: ['c'], shown: 'c', size: 1 }] },
		sides: [
			{ id: 5, side: 'bottom', columns: [{ id: 2, tabs: ['d'], shown: 'd', size: 1 }], size: 200, edge: true },
			{ id: 3, side: 'bottom', columns: [{ id: 9, tabs: ['e'], shown: 'e', size: 1, folded: true }], size: 150, edge: false },
		],
		sizes: { left: 420, top: 240, right: 500, bottom: 150 },
		mainPane: 7,
		focusedPane: 7,
	}),
	isRailFolded: true,
});
/** What is read of the sample once changed, its only layout written by itself */
const read = (change: (saved: any) => void): SavedShell & { layout: Layout } => {
	const { desktops, ...raw } = JSON.parse(JSON.stringify({ ...sample(), layout: currentDesktop(sample().desktops).layout }));
	change(raw);
	const saved = readSaved(raw, site)!;
	return { ...saved, layout: currentDesktop(saved.desktops).layout };
};

const isSound = (parts: Part[], way: string): boolean => parts.every(part => {
	const divided = partsOf(part);
	return part.size > 0 && (!divided || (divided.parts.length > 1 && divided.way !== way && isSound(divided.parts, divided.way)));
});

describe('reading a saved shell', () => {
	it('gives back what was saved, its columns numbered again', () => {
		const saved = read(() => {});
		assert.deepEqual(saved.tabs, sample().tabs);
		assert.deepEqual(saved.layout.main.columns, [
			{ id: 3, size: 2, rows: [{ id: 1, tabs: ['a'], shown: 'a', size: 3 }, { id: 2, tabs: ['b'], shown: 'b', size: 1 }] }, { id: 4, tabs: ['c'], shown: 'c', size: 1 },
		]);
		assert.equal(mainTab(saved.layout), 'c');
		assert.deepEqual(saved.layout.sides.map(area => [area.side, (area.columns[0] as Pane).tabs, area.size, area.edge]), [['bottom', ['d'], 200, true], ['bottom', ['e'], 150, false]]);
		assert.deepEqual([saved.layout.sizes, allPanes(saved.layout).filter(pane => pane.folded).map(pane => pane.tabs), saved.isRailFolded], [currentDesktop(sample().desktops).layout.sizes, [['e']], true]);
	});

	it('puts right parts of one part, those divided as what is around them, and those too deep to be true', () => {
		const pane = (tab: string) => ({ tabs: [tab], size: 1 });
		const columnsOf = (columns: unknown) => read(raw => Object.assign(raw.layout, { main: { columns }, sides: [] })).layout.main.columns;
		// The tab of the area that is left out goes to the first
		assert.deepEqual(columnsOf([{ size: 4, rows: [{ columns: [pane('a'), pane('b')] }] }, { size: 2, columns: [pane('c'), pane('d')] }]).map(part => [(part as Pane).tabs, part.size]).slice(0, 4), [[['a', 'e'], 2], [['b'], 2], [['c'], 1], [['d'], 1]]);
		let deep: object = pane('a');
		for (let depth = 0; depth < 5000; depth++)
			deep = depth % 2 ? { columns: [deep] } : { rows: [deep] };
		assert.ok(isSound(columnsOf([deep, pane('b')]), 'columns'));
	});

	it('is nothing for what is no shell, or one of another version', () => {
		for (const raw of [null, undefined, 3, 'x', [], {}, { version: 2, tabs: [], layout: {} }])
			assert.equal(readSaved(raw, site), null);
	});

	it('leaves out a tab whose page a tab may not show, and addresses of others from a history', () => {
		const saved = read(raw => {
			raw.tabs[0].history = ['javascript:alert(1)'];
			raw.tabs[1].history = ['https://other.test/', '/office/x', '/office/b'];
			raw.tabs[1].position = 2;
			raw.tabs[2].id = '"><img>';
		});
		assert.deepEqual(saved.tabs.map(each => each.id), ['b', 'd', 'e']);
		assert.deepEqual([saved.tabs[0]!.history, saved.tabs[0]!.position], [['/office/x', '/office/b'], 1]);
		assert.deepEqual(allTabs(saved.layout), ['b', 'e', 'd']);
	});

	it('makes a sound layout of a broken one, with every tab in one place', () => {
		for (const change of [
			(raw: any) => raw.layout = null,
			(raw: any) => raw.layout.main.columns = 'x',
			(raw: any) => raw.layout.main.columns[1] = raw.layout.main.columns[0],
			(raw: any) => raw.layout.main.columns[0].rows[0].shown = 'none',
			(raw: any) => raw.layout.main.columns[0].size = -1,
			(raw: any) => raw.layout.main.columns[0].rows[0].tabs = ['a', 'a', 'ghost', 5],
			(raw: any) => raw.layout.main.columns[0].rows[1] = raw.layout.main.columns[0].rows[0],
			(raw: any) => raw.layout.main.columns[0].rows = 'x',
			(raw: any) => raw.layout.main.columns[0].rows = [],
			(raw: any) => raw.layout.main.columns[0] = { id: 1, tabs: ['a', 'b'], size: 2 },
			(raw: any) => Object.assign(raw.layout, { mainPane: 99, focusedPane: {} }),
			(raw: any) => [...raw.layout.main.columns[0].rows, raw.layout.main.columns[1], ...raw.layout.sides.map((each: any) => each.columns[0])].forEach(pane => pane.folded = true),
			(raw: any) => raw.layout.sizes = { right: '9', bottom: null, middle: 3 },
			(raw: any) => raw.layout.sides[0].size = null,
			(raw: any) => raw.layout.sides[0].side = 'middle',
			(raw: any) => raw.layout.sides[1] = raw.layout.sides[0],
			(raw: any) => raw.layout.sides = ['top', { side: 'top' }, 3],
			(raw: any) => delete raw.layout.sides,
		]) {
			const { layout } = read(change);
			assert.deepEqual(allTabs(layout).sort(), ['a', 'b', 'c', 'd', 'e']);
			assert.ok(isSound(layout.main.columns, 'columns') && allPanes(layout).every(pane => pane.tabs.includes(pane.shown)));
			assert.ok(layout.sizes.right >= 240 && layout.sizes.bottom >= 96);
			assert.ok(layout.sides.every(area => area.side === 'bottom' && area.columns.length && area.size >= 96));
			assert.equal(new Set(layout.sides.map(area => area.id)).size, layout.sides.length);
			assert.ok(focusedTab(layout) !== null && mainTab(layout) !== null);
		}
	});
});

describe('reading several desktops', () => {
	const pane = (...tabs: string[]) => ({ main: { columns: [{ id: 1, tabs, shown: tabs[0], size: 1 }] }, mainPane: 1, focusedPane: 1 });
	const readList = (list: unknown, current: unknown = 1) => readSaved({ ...sample(), desktops: { list, current } }, site)!.desktops;

	it('gives back what was saved, one with no tab too', () => {
		const { list, current } = readList([{ id: 1, name: '', layout: pane('a', 'b', 'c') }, { id: 4, name: 'Post', layout: pane('d', 'e') }, { id: 2, name: '', layout: {} }], 4);
		assert.deepEqual(list.map(each => [each.id, each.name, allTabs(each.layout)]), [[1, '', ['a', 'b', 'c']], [4, 'Post', ['d', 'e']], [2, '', []]]);
		assert.equal(current, 4);
	});

	it('has each tab in one desktop, every tab somewhere, and no two of a number', () => {
		const { list, current } = readList([{ id: 1, layout: pane('a') }, { id: 1, name: 'x'.repeat(500), layout: pane('a', 'b') }, { id: '"><img>', name: {}, layout: null }, 7], 99);
		assert.deepEqual(list.map(each => allTabs(each.layout)), [['a', 'c', 'd', 'e'], ['b'], [], []]);
		assert.equal(new Set(list.map(each => each.id)).size, 4);
		assert.ok(list.every(each => Number.isInteger(each.id) && each.name.length <= 60));
		assert.equal(current, 1);
	});

	it('keeps the colour of each, and nothing that is not the id of one', () => {
		const colors = ['blue', 'my-own-2', 'red;x', 'url(//evil)', '', 7, null].map((color, index) => ({ id: index + 1, color, layout: {} }));
		assert.deepEqual(readList(colors).list.map(each => each.color), ['blue', 'my-own-2', null, null, null, null, null]);
	});

	it('is one desktop with every tab when there is no list', () => {
		for (const list of [[], null, 'x', {}])
			assert.deepEqual(readList(list).list.map(each => allTabs(each.layout).length), [5]);
	});
});

it('what a tab asked for is read, and nothing that is no mark or number of things', () => {
	const readOne = (attention: unknown) => read(raw => raw.tabs[0].attention = attention).tabs[0]!.attention;
	assert.deepEqual([true, 3, false, 0, -1, 1.5, '3', null, {}].map(readOne), [true, 3, false, false, false, false, false, false, false]);
});

it('opening a saved layout keeps the tabs whose page is in it, and says which others go', () => {
	let made = 0;
	const { layout, make, leave } = mergeSaved(sample(), [{ id: 'x', address: '/office/c', single: null }, { id: 'a', address: '/office/elsewhere', single: null }], () => 'new' + ++made);
	assert.deepEqual(make.map(each => [each.id, each.history[0]]), [['new1', '/office/a'], ['new2', '/office/b'], ['new3', '/office/d'], ['new4', '/office/e']]);
	assert.deepEqual(leave, ['a']);
	assert.deepEqual(allTabs(layout), ['new1', 'new2', 'x', 'new4', 'new3']);
	assert.equal(mainTab(layout), 'x');
});

it('a view that is open is the one of the layout, wherever it has gone since, and a page like it is not', () => {
	const saved = sample();
	saved.tabs[0]!.single = '/office/a';
	const { make, leave } = mergeSaved(saved, [{ id: 'plain', address: '/office/a', single: null }, { id: 'view', address: '/office/a?page=2', single: '/office/a' }], () => 'new');
	assert.equal(make.length, 4);
	assert.deepEqual(leave, ['plain']);
});
