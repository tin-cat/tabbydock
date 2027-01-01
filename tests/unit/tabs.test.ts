import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addressOf, arrive, arriveAside, arriveByStep, canStep, follow, HISTORY_LIMIT, makeTab, stepped, type Tab } from '../../src/tabs.ts';

const visit = (...addresses: string[]): Tab => addresses.slice(1).reduce((tab, address) => arrive(tab, address, 'push'), makeTab('t', addresses[0]!, ''));

describe('a tab\'s own back and forward', () => {
	it('steps through what it has shown, and a new page drops what was ahead', () => {
		let tab = visit('/a', '/b', '/c');
		tab = arriveByStep(tab, stepped(tab, -1)!, '/b');
		assert.deepEqual([addressOf(tab), canStep(tab, -1), canStep(tab, 1)], ['/b', true, true]);
		tab = arrive(tab, '/d', 'push');
		assert.deepEqual([tab.history, canStep(tab, 1)], [['/a', '/b', '/d'], false]);
	});

	it('keeps where a step really led when the page redirects', () => {
		assert.deepEqual(arriveByStep(visit('/a', '/b'), 0, '/login').history, ['/login', '/b']);
	});

	it('takes a reload, a replacement or the same address as no new page', () => {
		assert.deepEqual(arrive(visit('/a', '/b'), '/b', 'reload').history, ['/a', '/b']);
		assert.deepEqual(arrive(visit('/a', '/b'), '/c', 'replace').history, ['/a', '/c']);
		assert.deepEqual(arrive(visit('/a', '/b'), '/b', 'push').history, ['/a', '/b']);
	});

	it('follows the browser\'s own back to the nearest of its addresses', () => {
		const tab = arrive(visit('/a', '/b', '/a', '/c'), '/a', 'traverse');
		assert.equal(tab.position, 2);
		assert.deepEqual(tab.history, ['/a', '/b', '/a', '/c']);
	});

	it('goes back from a form\'s answer to the form, whose answer is no address to return to', () => {
		const tab = arriveAside(visit('/list', '/form'));
		assert.equal(addressOf(tab), '/form');
		assert.equal(stepped(tab, -1), 1);
		assert.equal(stepped(tab, 1), null);
		assert.deepEqual(arrive(tab, '/form', 'reload'), tab);
		assert.deepEqual(arrive(tab, '/next', 'push').history, ['/list', '/form', '/next']);
	});

	it('is sent to an address as by a link, or in place of one that never arrived', () => {
		const sent = follow(visit('/a', '/b', '/c'), '/d', false);
		assert.deepEqual(sent.history, ['/a', '/b', '/c', '/d']);
		assert.equal(sent.position, 3);
		const back = arriveByStep(visit('/a', '/b', '/c'), 1, '/b');
		assert.deepEqual(follow(back, '/d', false).history, ['/a', '/b', '/d']);
		assert.deepEqual(follow(back, '/d', true).history, ['/a', '/d']);
		assert.equal(follow(visit('/a'), '/d', true).position, 0);
	});

	it('remembers so many addresses and no more', () => {
		const tab = visit(...Array.from({ length: HISTORY_LIMIT + 5 }, (_, index) => '/' + index));
		assert.equal(tab.history.length, HISTORY_LIMIT);
		assert.equal(addressOf(tab), '/' + (HISTORY_LIMIT + 4));
	});
});
