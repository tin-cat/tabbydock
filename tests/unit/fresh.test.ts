import assert from 'node:assert/strict';
import { it } from 'node:test';
import { readFresh } from '../../src/fresh.ts';

it('fresh options are taken as they are given, each one that may change', () => {
	const given = {
		name: 'Office', version: '7', pagesVersion: 'es', sleepAfter: 0, narrowBelow: 600, search: '/search?q=', icons: { classes: 'ti ti-' },
		menu: [{ title: 'Tools', items: [{ title: 'Orders', address: '/orders', icon: 'box', badge: 4, keywords: 'buy', area: 'bottom', single: true }] }, { items: [] }],
		screens: [{ title: 'Hidden', address: '/hidden', badge: null }],
		texts: { search: 'Buscar', actions: { newTab: 'Pestaña nueva' }, colors: { red: 'Rojo' } },
		shortcuts: { palette: 'Ctrl+P', closeTab: null },
		desktopColors: [{ id: 'sales', name: 'Sales', color: '#0a7f5a' }],
	};
	assert.deepEqual(readFresh(given), { options: given, refused: null });
	const run = (): void => {};
	assert.deepEqual(readFresh({ commands: [{ title: 'New', run }], search: run, icons: run }).options, { commands: [{ title: 'New', run }], search: run, icons: run });
	assert.deepEqual(readFresh({ name: undefined }), { options: {}, refused: null });
});

it('what is set once, or is not an option, is left out and named, each as what it is', () => {
	assert.deepEqual(readFresh({ name: 'Office', home: '/other', scope: '/', storage: 'x', addressBar: 'hash', refresh: '/again', constructor: 1, color: 'red' }), {
		options: { name: 'Office' }, refused: 'set once, when the shell is made: home, scope, storage, addressBar, refresh; not options of the shell: constructor, color',
	});
	assert.equal(readFresh({ menus: [] }).refused, 'not options of the shell: menus');
	assert.equal(readFresh({ home: '/other' }).refused, 'set once, when the shell is made: home');
});

it('an option that is not as it must be is refused with all the others', () => {
	for (const given of [
		null, 'menu', 3, [], undefined,
		{ menu: 'Orders' }, { menu: [{ title: 'No items' }] }, { menu: [{ items: [{ title: 'No address' }] }] }, { menu: [{ items: [{ title: 'T', address: '/a', area: 'middle' }] }] }, { menu: [{ items: [null] }] },
		{ menu: [{ items: [{ title: 'T', address: '/a', single: 'yes' }] }] }, { screens: {} }, { name: 3 }, { version: 7 }, { pagesVersion: null }, { sleepAfter: '30' }, { narrowBelow: NaN },
		{ texts: 'Buscar' }, { texts: { search: 3 } }, { texts: { actions: 'x' } }, { texts: { colors: { red: 1 } } }, { shortcuts: { palette: 3 } }, { shortcuts: [] },
		{ commands: [{ title: 'No run' }] }, { search: 3 }, { icons: { sprite: 3 } }, { icons: 'ti' }, { desktopColors: [{ id: 'a', name: 'A' }] },
	])
		assert.throws(() => readFresh(given), /Tabbydock/, JSON.stringify(given));
	// One that is wrong among others that are right: none of them is given
	assert.throws(() => readFresh({ name: 'Office', menu: 'Orders' }), /"menu"/);
});
