import assert from 'node:assert/strict';
import { it } from 'node:test';
import { sumAttention } from '../../src/attention.ts';
import { addDesktop, currentDesktop, everyTab, goToDesktop, oneDesktop, placeOf, removeAnywhere, removeDesktop, renameDesktop, showAnywhere, takeToDesktop, type Desktops } from '../../src/desktops.ts';
import { addTab, allTabs, emptyLayout, focusedTab } from '../../src/layout.ts';

/** a and b in the first, r at its right; c in the second, which is on the screen */
const two = (): Desktops => addDesktop(oneDesktop(addTab(addTab(addTab(emptyLayout(), 'a'), 'b'), 'r', { area: 'right' })), 'Post', addTab(emptyLayout(), 'c'));
const tabsOf = ({ list }: Desktops): string[][] => list.map(each => allTabs(each.layout));

it('a new desktop is the one on the screen, and has the least number that is free', () => {
	const three = addDesktop(two());
	assert.deepEqual([three.list.map(each => each.id), three.current], [[1, 2, 3], 3]);
	const again = addDesktop(removeDesktop(three, 2));
	assert.deepEqual(again.list.map(each => each.id), [1, 3, 2]);
});

it('one that is closed gives its place on the screen to the next, and the only one stays', () => {
	const three = addDesktop(two());
	assert.equal(removeDesktop(goToDesktop(three, 1), 1).current, 2);
	assert.equal(removeDesktop(three, 3).current, 2);
	assert.equal(removeDesktop(three, 1).current, 3);
	const one = oneDesktop();
	assert.equal(removeDesktop(one, 1), one);
	assert.equal(removeDesktop(three, 9), three);
});

it('a tab is shown with its desktop, and a tab of none changes nothing', () => {
	const shown = showAnywhere(two(), 'a');
	assert.deepEqual([shown.current, focusedTab(currentDesktop(shown).layout)], [1, 'a']);
	const before = two();
	for (const same of [showAnywhere(before, 'z'), removeAnywhere(before, 'z'), takeToDesktop(before, 'z', 1), takeToDesktop(before, 'c', 2), takeToDesktop(before, 'c', 9), goToDesktop(before, 9)])
		assert.equal(same, before);
});

it('a tab taken to another desktop is in that one alone, in the area it was in, and the screen stays', () => {
	const taken = takeToDesktop(two(), 'r', 2);
	assert.deepEqual(tabsOf(taken), [['a', 'b'], ['c', 'r']]);
	assert.deepEqual([placeOf(taken, 'r')!.area, taken.current], ['right', 2]);
	const emptied = takeToDesktop(two(), 'c', 1);
	assert.deepEqual([tabsOf(emptied), everyTab(emptied)], [[['a', 'b', 'c', 'r'], []], ['a', 'b', 'c', 'r']]);
	assert.deepEqual(tabsOf(two()), [['a', 'b', 'r'], ['c']]);
});

it('a name is trimmed and has an end', () => {
	assert.equal(renameDesktop(two(), 2, ' Orders ').list[1]!.name, 'Orders');
	assert.equal(renameDesktop(two(), 2, 'x'.repeat(500)).list[1]!.name.length, 60);
});

it('what several tabs ask for is how many things there are, or a mark when none says', () => {
	assert.deepEqual([[], [false, false], [false, true], [true, 2], [2, 3, false]].map(sumAttention), [false, false, true, 2, 5]);
});
