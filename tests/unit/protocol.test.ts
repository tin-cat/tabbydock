import assert from 'node:assert/strict';
import { it } from 'node:test';
import { fromPage, fromPeer, fromShell, namesOf, toPage, toPeer, toShell } from '../../src/protocol.ts';

const origin = 'https://app.test';
const frame = {} as Window;
const event = (data: unknown, change: object = {}): MessageEvent => ({ origin, source: frame, data, ...change }) as MessageEvent;
const tabOf = (source: unknown): string | null => source === frame ? 'a' : null;
const page = (data: object, change?: object) => fromPage(event({ tabbydock: 'page', page: 'p', ...data }, change), origin, tabOf);

it('a page is heard, and known by the shell it speaks from', () => {
	assert.deepEqual(page({ type: 'unsaved', isUnsaved: true }), { from: 'a', message: { page: 'p', type: 'unsaved', isUnsaved: true } });
	assert.ok(page({ type: 'open', address: '/x', area: null, background: false }));
	assert.deepEqual(page({ type: 'attention', attention: 3 })?.message, { page: 'p', type: 'attention', attention: 3 });
	assert.ok(page({ type: 'commands', commands: [{ id: '0', title: 'T', icon: null, keywords: '' }] }));
});

it('a page that says the options are stale hands nothing over: the shell asks the application', () => {
	assert.deepEqual(page({ type: 'refresh', menu: [{ items: [{ title: 'Its own', address: '/x' }] }], texts: { search: 'Its own' }, options: {} })?.message, { page: 'p', type: 'refresh' });
});

it('what has changed and what is shown are names with no spaces, not too many and not too long', () => {
	assert.deepEqual(page({ type: 'changed', names: ['orders', 'order:1042'] })?.message, { page: 'p', type: 'changed', names: ['orders', 'order:1042'] });
	assert.deepEqual(page({ type: 'shows', names: [], isOwn: true })?.message, { page: 'p', type: 'shows', names: [], isOwn: true });
	for (const names of ['orders', ['two words'], [''], [3], ['x'.repeat(101)], Array.from({ length: 51 }, (_, index) => 'n' + index), null])
		assert.equal(page({ type: 'changed', names }), null, JSON.stringify(names));
	assert.equal(page({ type: 'shows', names: ['orders'] }), null);
	assert.deepEqual(namesOf('  orders  order:1042\norders '), ['orders', 'order:1042']);
	assert.deepEqual(namesOf(null), []);
	assert.deepEqual(namesOf('x'.repeat(101) + ' kept'), ['kept']);
	assert.equal(namesOf(Array.from({ length: 60 }, (_, index) => 'n' + index).join(' ')).length, 50);
	assert.deepEqual(fromShell(event({ tabbydock: 'shell', type: 'changed', names: ['orders'] }), origin, frame), { type: 'changed', names: ['orders'] });
	assert.equal(fromShell(event({ tabbydock: 'shell', type: 'changed', names: 'orders' }), origin, frame), null);
});

it('no other site is heard, no window that is not one of ours, and nothing in another shape', () => {
	const said = { type: 'unsaved', isUnsaved: true };
	assert.equal(page(said, { origin: 'https://other.test' }), null);
	assert.equal(page(said, { origin: 'null' }), null);
	assert.equal(page(said, { source: {} }), null);
	assert.equal(page(said, { source: null }), null);
	assert.equal(fromPage(event({ ...said, page: 'p' }), origin, tabOf), null);
	for (const data of [
		{ type: 'unsaved', isUnsaved: 1 }, { type: 'none' }, { type: 'attention' }, { type: 'attention', attention: '3' }, { type: 'attention', attention: 0 }, { type: 'attention', attention: 1.5 }, { type: 'attention', attention: Infinity }, { type: 'open', address: 3, area: null, background: false }, { type: 'open', address: '/x', area: 'middle', background: false },
		{ type: 'about', title: {}, icon: null }, { type: 'commands', commands: [{ id: '0' }] }, { type: 'commands', commands: [null] }, { type: 'hello', page: 7 },
	])
		assert.equal(page(data), null, JSON.stringify(data));
	for (const data of [null, 'hello', 3, undefined])
		assert.equal(fromPage(event(data), origin, tabOf), null);
});

it('a page hears its own shell alone, and a shell only those of its session', () => {
	const run = { tabbydock: 'shell', type: 'run', command: '0' };
	assert.ok(fromShell(event(run), origin, frame));
	assert.equal(fromShell(event(run), origin, {} as Window), null);
	assert.equal(fromShell(event(run, { origin: 'https://other.test' }), origin, frame), null);
	assert.ok(fromPeer(event({ tabbydock: 'peer', type: 'show', tab: 'a' }), origin, source => source === frame));
	assert.equal(fromPeer(event({ tabbydock: 'peer', type: 'show', tab: 'a' }), origin, () => false), null);
	// What one kind of sender may say is nothing from another
	assert.equal(fromPeer(event(run), origin, () => true), null);
});

it('what is said is for this site alone', () => {
	const told: unknown[] = [];
	const other = { postMessage: (_: unknown, target: unknown) => told.push(target) } as unknown as Window;
	toPage(other, origin, { type: 'shown' });
	toPeer(other, origin, { type: 'show', tab: 'a' });
	toShell(other, origin, { page: 'p', type: 'hello' });
	assert.deepEqual(told, [origin, origin, origin]);
});
