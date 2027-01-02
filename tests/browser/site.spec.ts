/** The project's website: its links, the documentation in a shell made of files, and the demo answered by a service worker */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { SITE } from './ports.ts';
import { expect, pageOf, screen, settled, shownTab, tab, tabs, test } from './shared.ts';

const at = (path: string, host = 'localhost'): string => `http://${host}:${SITE}${path}`;
const out = resolve(import.meta.dirname, '../../dist-site');

test('every link of the site leads somewhere, and to a place that is there', () => {
	const ids = (file: string): Set<string> => new Set([...readFileSync(file, 'utf8').matchAll(/ id="([^"]+)"/g)].map(match => match[1]!));
	/** The file an address of the site is for */
	const fileOf = (path: string): string => path.endsWith('/') ? path + 'index.html' : path;
	const wrong: string[] = [];
	let checked = 0;
	// The demo's own page is checked by running it: its addresses are answered by its worker
	for (const file of globSync('**/*.html', { cwd: out }).filter(each => each !== '404.html')) {
		for (const [, address] of readFileSync(resolve(out, file), 'utf8').matchAll(/ (?:href|src|srcset)="([^"]+)"/g)) {
			if (/^[a-z][a-z0-9+.-]*:/.test(address!) || address!.startsWith('#'))
				continue;
			// The shell's address has the tab's after the #, which is an address too
			const [path, ...rest] = address!.split('#');
			const place = rest.join('#');
			const target = fileOf(resolve(out, dirname(file), path!) + (path!.endsWith('/') ? '/' : ''));
			const inShell = place.startsWith('/') ? fileOf(out + place.split('#')[0]) : null;
			checked++;
			if (!existsSync(target) || (inShell && !existsSync(inShell)))
				wrong.push(`${file}: ${address}`);
			else if (place && !inShell && !ids(target).has(place))
				wrong.push(`${file}: ${address} (no such place)`);
		}
	}
	expect(wrong).toEqual([]);
	expect(checked).toBeGreaterThan(300);
});

test('a search engine is told of the home page and of each page of the documentation, which says what it is', async ({ request }) => {
	const home = await (await request.get(at('/'))).text();
	expect(home).toContain('<link rel="canonical" href="https://tabbydock.tin.cat/">');
	expect(home).not.toContain('noindex');
	// What is said of the site to a search engine is data that reads as such
	const about = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(home)![1]!);
	expect(about['@graph'].map((each: any) => each['@type'])).toEqual(['WebSite', 'SoftwareSourceCode']);
	expect(await (await request.get(at('/robots.txt'))).text()).toContain('Sitemap: https://tabbydock.tin.cat/sitemap.xml');

	const listed = [...(await (await request.get(at('/sitemap.xml'))).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(found => found[1]!);
	expect(listed[0]).toBe('https://tabbydock.tin.cat/');
	expect(listed).toHaveLength(21);
	const described = new Set<string>();
	for (const address of listed.slice(1)) {
		const answer = await request.get(at(new URL(address).pathname));
		expect(answer.ok(), address).toBe(true);
		const text = await answer.text();
		expect(text, address).toContain(`<link rel="canonical" href="${address}">`);
		expect(text, address).not.toContain('noindex');
		expect(text, address).toMatch(/<title>[^<]+ - Tabbydock documentation<\/title>/);
		described.add(/<meta name="description" content="([^"]{50,160})">/.exec(text)![1]!);
	}
	expect(described.size).toBe(20);
});

test('a link of the home page to the documentation leads to the page by itself, and with the script to that page in the shell', async ({ page, request }) => {
	const written = [...(await (await request.get(at('/'))).text()).matchAll(/<a [^>]*href="(docs\/[^"]*)"/g)].map(found => found[1]!);
	expect(written.filter(href => !href.startsWith('docs/pages/'))).toEqual(['docs/']);
	await page.goto(at('/'));
	await page.getByRole('contentinfo').getByRole('link', { name: 'Symfony' }).click();
	await expect(page).toHaveURL(at('/docs/#/docs/pages/frameworks/symfony.html'));
	await expect(tab(page, 'Symfony')).toBeVisible();
});

test('the site says to an AI assistant where each thing is, with links that lead to the files, and has the documentation in one file', async ({ request }) => {
	const short = await (await request.get(at('/llms.txt'))).text();
	expect(short).toContain('## Rules for assistants');
	const links = [...short.matchAll(/\]\(([^)]+)\)/g)].map(found => found[1]!);
	expect(links.length).toBeGreaterThan(30);
	expect(links.filter(link => !link.startsWith('https://'))).toEqual([]);
	const whole = await (await request.get(at('/llms-full.txt'))).text();
	expect(whole.match(/^File: https:\/\/raw\.githubusercontent\.com\/tin-cat\/tabbydock\/main\/\S+\.md$/gm)).toHaveLength(20);
	expect(whole).toContain('Sec-Fetch-Dest');
});

test('the button beside the command that installs it copies it', async ({ context, page, browserName }) => {
	// The one engine the tests can read the clipboard of
	test.skip(browserName !== 'chromium');
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto(at('/'));
	await page.getByRole('button', { name: 'Copy the command' }).click();
	await expect(page.locator('.install [role=status]')).toHaveText('Copied');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install tabbydock');
});

test('visits are counted on the published address, and nowhere else', async ({ context, page }) => {
	// Nothing of this test leaves the machine: the published address is answered with the built site, and Matomo's with nothing
	const asked: string[] = [];
	// (the film is read from an address of the page's own making, which is no server's)
	await context.route(address => address.protocol !== 'blob:' && address.hostname !== 'localhost', async route => {
		const address = new URL(route.request().url());
		asked.push(address.hostname + address.pathname);
		if (address.hostname === 'tabbydock.tin.cat')
			await route.fulfill({ response: await route.fetch({ url: at(address.pathname) }) });
		else if (address.hostname === 'garfield.tin.cat')
			await route.fulfill({ contentType: 'text/javascript', body: '' });
		else
			await route.abort();
	});
	const counted = (): Promise<unknown> => page.evaluate(() => (window as { _paq?: unknown })._paq ?? null);

	await page.goto(at('/'));
	await expect(page.locator('.film video')).toBeVisible();
	expect(await counted()).toBeNull();
	expect(asked).toEqual([]);

	await page.goto('https://tabbydock.tin.cat/');
	await expect.poll(() => asked).toContain('garfield.tin.cat/matomo.js');
	expect(await counted()).toContainEqual(['setSiteId', '31']);
	// The page's own policy let that one script in, and would not another server's
	expect(await page.evaluate(() => new Promise(done => {
		addEventListener('securitypolicyviolation', () => done('refused'), { once: true });
		const script = document.createElement('script');
		script.src = 'https://example.com/x.js';
		script.onload = script.onerror = () => done('asked for');
		document.head.append(script);
	}))).toBe('refused');
});

async function openDocs(page: Page, address = '/docs/'): Promise<void> {
	await page.goto(at(address));
	await expect(tabs(page).first()).toBeVisible();
	await settled(page);
}

test('the documentation: pages that are files, in tabs, with the address of the one in front after the #', async ({ page }) => {
	await openDocs(page);
	await expect(shownTab(page)).toHaveText('Overview');
	await expect(screen(page).locator('.alone')).toBeHidden();

	await page.getByRole('link', { name: 'Getting started', exact: true }).click();
	await expect(shownTab(page)).toHaveText('Getting started');
	await expect(page).toHaveURL(at('/docs/#/docs/pages/getting-started.html'));

	// A link of the Markdown file leads to the page made from the file it named, in the same tab
	await screen(page).getByRole('link', { name: "The server's part" }).first().click();
	await expect(shownTab(page)).toHaveText("The server's part");
	await expect(page).toHaveURL(/#\/docs\/pages\/server\.html/);
	await expect(screen(page).locator('pre span[class^=k]').first()).toBeVisible();

	// The parts of each page are found from the palette
	await page.keyboard.press('ControlOrMeta+k');
	await page.getByRole('combobox').fill('light and dark');
	await page.getByRole('option', { name: /Theming: Light and dark/ }).click();
	await expect(page).toHaveURL(at('/docs/#/docs/pages/theming.html#light-and-dark'));
	await expect(screen(page).getByRole('heading', { name: 'Light and dark' })).toBeInViewport();
});

test('a page of the documentation seen by itself leads to the shell, with that page at that place', async ({ page }) => {
	await page.goto(at('/docs/pages/frameworks/symfony.html#then'));
	await page.getByRole('link', { name: "Read this in the documentation's shell" }).click();
	await expect(page).toHaveURL(at('/docs/#/docs/pages/frameworks/symfony.html#then'));
	await expect(shownTab(page)).toHaveText('Symfony');
	await expect(screen(page).getByRole('heading', { name: 'Then' })).toBeInViewport();
});

async function openDemo(page: Page, address = '/demo/'): Promise<void> {
	await page.goto(at(address));
	await expect(tabs(page).first()).toBeVisible();
	await settled(page);
}
/** How many films wait on the watchlist */
const listed = async (page: Page): Promise<number> => page.evaluate(async () => (await (await fetch('/demo/counts.json')).json()).listed);
/** Keeps for later the film that the first desktop has a tab of */
async function keepOne(page: Page): Promise<void> {
	await tab(page, 'Forbidden Planet').click();
	await settled(page);
	await pageOf(page, 'Forbidden Planet').getByRole('button', { name: 'Add to watchlist' }).click();
	await expect(pageOf(page, 'Forbidden Planet').getByRole('button', { name: 'On your watchlist' })).toBeVisible();
}

test('the demo: the archive, with its forms, answered by a service worker under a path of the site', async ({ page }) => {
	await openDemo(page);
	const before = await listed(page);
	await keepOne(page);
	await expect(page).toHaveURL(at('/demo/films/forbidden-planet'));
	expect(await listed(page)).toBe(before + 1);

	// A link opens under the same path, and the address is the page's own, with no #
	await tab(page, 'All films').click();
	await pageOf(page, 'All films').getByRole('link', { name: /^Alien/ }).click();
	await expect(page).toHaveURL(at('/demo/films/alien'));
	const answer = await page.evaluate(async () => (await fetch('/demo/films/alien')).headers.get('Content-Security-Policy'));
	expect(answer).toContain("frame-ancestors 'self'");
});

test('the demo starts at any of its addresses, which the site has no file for', async ({ page }) => {
	await openDemo(page, '/demo/films/alien');
	await expect(page.getByRole('tab', { name: 'Alien', selected: true })).toBeVisible();
	await expect(pageOf(page, 'Alien').getByRole('heading', { level: 1 })).toBeVisible();
});

test('the demo keeps what a form changed when its worker is stopped and started again', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium', 'Only Chromium lets a test stop a worker');
	await openDemo(page);
	const before = await listed(page);
	await keepOne(page);
	await expect.poll(() => listed(page)).toBe(before + 1);
	const session = await page.context().newCDPSession(page);
	await session.send('ServiceWorker.enable');
	await session.send('ServiceWorker.stopAllWorkers');
	expect(await listed(page)).toBe(before + 1);
});

test('the demo refuses a form sent from another site', async ({ page }) => {
	await openDemo(page);
	const before = await listed(page);

	// From a page of no site at all: the form arrives, and nothing is kept for later
	await page.goto('about:blank');
	await page.evaluate(action => {
		const form = Object.assign(document.createElement('form'), { method: 'post', action });
		document.body.append(form);
		form.submit();
	}, at('/demo/films/alien/list'));
	await page.waitForURL(at('/demo/films/alien/list'));

	await openDemo(page);
	expect(await listed(page)).toBe(before);
});
