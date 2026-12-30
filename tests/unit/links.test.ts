import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tabAddress, webAddress } from '../../src/addresses.ts';
import { routeLink, type LinkClick } from '../../src/links.ts';

const site = { origin: 'https://app.test', scope: '/office/' };

describe('the addresses a tab may show', () => {
	it('are the paths of this site inside the scope', () => {
		assert.equal(tabAddress(site, '/office/orders?page=2#last'), '/office/orders?page=2#last');
		assert.equal(tabAddress(site, 'orders'), '/office/orders');
		assert.equal(tabAddress(site, '../', 'https://app.test/office/orders/7'), '/office/');
		assert.equal(tabAddress({ ...site, scope: '/office' }, '/office'), '/office');
	});

	it('are nothing else, however they are written', () => {
		for (const address of [
			'/', '/officer/', '/office/../secret', 'https://other.test/office/', '//other.test/office/', '\\\\other.test/office/', 'http://app.test/office/',
			'javascript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'blob:https://app.test/office/1', 'https://', 'https://app.test:444/office/',
		])
			assert.equal(tabAddress(site, address), null, address);
	});
});

it('a tab of the browser is opened for a page of the web alone', () => {
	assert.equal(webAddress('/help', 'https://app.test/office/'), 'https://app.test/help');
	assert.equal(webAddress('https://other.test', 'https://app.test/'), 'https://other.test/');
	for (const address of ['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'blob:https://app.test/1', 'file:///etc', 'https://'])
		assert.equal(webAddress(address, 'https://app.test/'), null, address);
});

describe('a click on a link', () => {
	const route = (click: Partial<LinkClick>, isMac = false) => routeLink({
		href: 'https://app.test/office/orders', target: '', isDownload: false, button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, viewPath: null, ...click,
	}, site, isMac);
	const tab = (background: boolean) => ({ to: 'tab', address: '/office/orders', background });
	const page = { to: 'page' };

	it('is the page\'s own when it is plain', () => {
		assert.deepEqual(route({}), page);
		assert.deepEqual(route({ target: '_top' }), page);
	});

	it('opens a tab behind with Ctrl or the middle button, in front with Shift too', () => {
		assert.deepEqual(route({ ctrlKey: true }), tab(true));
		assert.deepEqual(route({ button: 1 }), tab(true));
		assert.deepEqual(route({ ctrlKey: true, shiftKey: true }), tab(false));
	});

	it('takes Cmd for Ctrl on a Mac, where a Ctrl click is the menu', () => {
		assert.deepEqual(route({ metaKey: true }, true), tab(true));
		assert.deepEqual(route({ ctrlKey: true }, true), page);
	});

	it('opens a tab in front for a link that asks for a new window', () => {
		assert.deepEqual(route({ target: '_blank' }), tab(false));
	});

	it('leaves the application in a tab of the browser', () => {
		const href = 'https://other.test/';
		assert.deepEqual(route({ href }), { to: 'browser', address: href });
		assert.deepEqual(route({ href, ctrlKey: true }), page);
		assert.deepEqual(route({ href: 'https://app.test/public' }), { to: 'browser', address: 'https://app.test/public' });
	});

	it('leaves alone a download, another scheme and the browser\'s other clicks', () => {
		for (const click of [{ isDownload: true, ctrlKey: true }, { href: 'mailto:a@b.test' }, { href: 'javascript:void(0)' }, { shiftKey: true }, { altKey: true }, { button: 2 }])
			assert.deepEqual(route(click), page);
	});

	it('leaves a view where it is when it leads to another path, and moves within its own', () => {
		assert.deepEqual(route({ viewPath: '/office/readings' }), tab(false));
		assert.deepEqual(route({ viewPath: '/office/orders', href: 'https://app.test/office/orders?page=2' }), page);
	});
});
