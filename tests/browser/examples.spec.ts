/** Each example does what it is there to show */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import type { Page } from '@playwright/test';
import { EXAMPLES } from './ports.ts';
import { button, expect, pageOf, screen, settled, shownTab, strips, tab, tabs, test } from './shared.ts';

const at = (example: keyof typeof EXAMPLES, path = '/'): string => `http://localhost:${EXAMPLES[example]}${path}`;
const newTab = { modifiers: ['ControlOrMeta' as const] };

async function open(page: Page, example: keyof typeof EXAMPLES, path = '/'): Promise<void> {
	await page.goto(at(example, path));
	await expect(tabs(page).first()).toBeVisible();
	await settled(page);
}

test('smallest: a shell from two answers and one element', async ({ page }) => {
	await open(page, 'smallest');
	await expect(tabs(page)).toHaveText(['Notes']);
	await screen(page).getByRole('link', { name: 'Tea' }).click(newTab);
	await expect(tabs(page)).toHaveText(['Notes', 'Tea']);
	expect((await page.request.get(at('smallest', '/tea'))).headers()['vary']).toBe('Sec-Fetch-Dest');
});

test('layouts: a first layout, a link that opens beside, and a saved one', async ({ page }) => {
	await open(page, 'layouts');
	expect(await Promise.all([strips(page, 'main'), strips(page, 'right'), strips(page, 'bottom')])).toEqual([['Planets'], ['Years'], ['To scale']]);
	await pageOf(page, 'Planets').getByRole('link', { name: 'Mars, beside' }).click();
	await expect.poll(() => strips(page, 'main')).toEqual(['Planets', 'Mars']);
	await button(page, 'Saved layouts').click();
	await page.getByRole('button', { name: 'Giants' }).first().click();
	await expect.poll(() => strips(page, 'main')).toEqual(['Jupiter', 'Saturn']);
});

test('palette: open at first, finds a colour, and has the commands of the one in front', async ({ page }) => {
	await open(page, 'palette');
	const field = page.getByRole('combobox');
	await field.fill('verdi');
	await expect(page.getByRole('option', { name: /Verdigris/ })).toBeVisible();
	await field.press('Enter');
	await expect(shownTab(page)).toHaveText('Verdigris');
	await settled(page);
	const value = pageOf(page, 'Verdigris').locator('.value');
	await expect(value).toHaveText('hsl(164 38% 48%)');
	await page.keyboard.press('ControlOrMeta+K');
	await field.fill('lighter');
	await field.press('Enter');
	await expect(value).toHaveText('hsl(164 38% 54%)');
});

test('page: a letter names its tab, has unsaved work, and is kept', async ({ page }) => {
	await open(page, 'page', '/letters/1');
	const letter = screen(page);
	await letter.getByLabel('To').fill('The postman');
	await expect(shownTab(page)).toHaveAccessibleName('The postman (unsaved work)');
	await letter.getByRole('button', { name: 'Keep it' }).click();
	await expect(shownTab(page)).toHaveAccessibleName('The postman');
	await letter.getByRole('button', { name: 'Sign it' }).click();
	await expect(shownTab(page)).toHaveAccessibleName('The postman (unsaved work)');
});

test('changed: the list is loaded again, the board draws itself again, and a note being written is left alone', async ({ page }, info) => {
	// It keeps the orders in its memory: each run has a server of its own
	const port = 4350 + info.parallelIndex;
	const server = spawn(process.execPath, ['examples/changed/server.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
	try {
		await once(server.stdout, 'data');
		await page.goto(`http://localhost:${port}/`);
		await expect(tabs(page).first()).toBeVisible();
		await settled(page);
		const list = pageOf(page, 'Orders');
		const board = pageOf(page, 'Board');
		await expect(list.locator('.orders li').first()).toContainText('In the oven');
		await expect(board.locator('[data-count]')).toHaveText(['2', '1', '1']);

		// A second tab of the same order, with a note begun in it
		const ofOrder = () => page.frames().filter(frame => frame.url().endsWith('/orders/0'));
		await expect.poll(() => ofOrder().length).toBe(1);
		const [order] = ofOrder();
		await list.getByRole('link', { name: /Two rye loaves/ }).click(newTab);
		await expect.poll(() => ofOrder().length).toBe(2);
		const written = ofOrder().find(frame => frame !== order)!;
		// It opened behind the list: it is brought in front, as whoever writes in it would
		await tabs(page).nth(1).click();
		await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
		await written.getByLabel('Note').fill('And one more');
		await expect(page.getByRole('tab', { name: 'Two rye loaves (unsaved work)' })).toHaveCount(1);

		await order!.getByRole('button', { name: 'Ready' }).click();
		// The list is behind now: it is loaded again when it is next shown
		await page.getByRole('tab', { name: 'Orders', exact: true }).click();
		await expect(list.locator('.orders li').first()).toContainText('Ready');
		await expect(board.locator('[data-count]')).toHaveText(['2', '0', '2']);
		await expect(board.getByRole('status')).toContainText('Drawn again once with nothing loaded');
		await expect(page.getByRole('tab', { name: /out of date/ })).toHaveCount(1);
		await page.getByRole('tab', { name: /out of date/ }).click();
		await expect(written.getByLabel('Note')).toHaveValue('And one more');
	}
	finally {
		server.kill();
		await once(server, 'exit');
	}
});

test('server: each person has their own layouts, which nobody without the token changes', async ({ page, context }, info) => {
	// It keeps the layouts in its memory: each run has a server of its own
	const port = 4330 + info.parallelIndex;
	const server = spawn(process.execPath, ['examples/server/server.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
	const own = (path = '/') => `http://localhost:${port}${path}`;
	try {
		await once(server.stdout, 'data');
		await runServer();
	}
	finally {
		server.kill();
		await once(server, 'exit');
	}

	async function runServer(): Promise<void> {
		const signIn = async (name: string) => {
			await page.getByRole('button', { name }).click();
			await expect(tabs(page).first()).toBeVisible();
			await settled(page);
		};
		expect((await page.request.post(own('/login'), { form: { person: 'ines' }, maxRedirects: 0 })).status()).toBe(400);
		await page.goto(own());
		await signIn('Inés');
		await expect(tabs(page)).toHaveText(['Shelf']);
		const kept = page.waitForResponse(response => response.request().method() === 'PUT' && response.request().postData()!.includes('/books/pride'));
		await screen(page).getByRole('link', { name: /Pride/ }).click(newTab);
		await kept;
		expect((await page.request.put(own('/layouts/last'), { data: {} })).status()).toBe(403);
		expect((await page.request.get(own('/layouts/last'))).status()).toBe(200);

		// A list is in the menu as soon as the page that follows the form arrives, and the other tab is as it was
		const menu = page.getByRole('navigation', { name: 'Menu' });
		const pride = pageOf(page, 'Pride and Prejudice');
		await pride.locator('body').evaluate(body => void (body.dataset.kept = 'yes'));
		await screen(page).getByRole('textbox', { name: 'A new list' }).fill('To <read> again');
		await screen(page).getByRole('button', { name: 'Add it' }).click();
		await expect(menu.getByRole('link', { name: 'To <read> again' })).toBeVisible();
		expect(await pride.locator('body').evaluate(body => body.dataset.kept)).toBe('yes');
		// Another language: the shell's words at once, and the page of the other tab when it is next shown
		await screen(page).getByRole('button', { name: 'Leer en español' }).click();
		await expect(menu.getByRole('button', { name: 'Buscar' })).toBeVisible();
		await expect(menu.getByRole('link', { name: 'Estante' })).toBeVisible();
		// And what is the application's in the shell's document, which its own `refresh` sees to
		await expect(page.locator('html')).toHaveAttribute('lang', 'es');
		await expect(menu.getByText('El estante de Inés')).toBeVisible();
		await tab(page, 'Pride and Prejudice').click();
		await expect(screen(page).getByRole('link', { name: 'Estante' })).toBeVisible();
		await tab(page, 'Estante').click();
		await screen(page).getByRole('button', { name: 'Read in English' }).click();
		await expect(menu.getByRole('button', { name: 'Search' })).toBeVisible();

		// The login page is not left inside a tab
		await screen(page).getByRole('button', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(own('/login'));
		await expect(page.locator('.tabbydock')).toHaveCount(0);
		expect((await context.request.get(own('/layouts/last'), { maxRedirects: 0 })).status()).toBe(303);

		await signIn('Oto');
		await expect(tabs(page)).toHaveText(['Shelf']);
		// Another browser window of Inés, which has kept nothing of its own
		await context.clearCookies();
		const again = await context.newPage();
		await page.close();
		await again.goto(own());
		await again.getByRole('button', { name: 'Inés' }).click();
		await expect(tabs(again)).toHaveText(['Shelf', 'Pride and Prejudice']);
	}
});

test('tabler: the shell follows the theme of the pages', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await open(page, 'tabler');
	const colours = () => page.locator('.tabbydock').evaluate(root => [getComputedStyle(root).getPropertyValue('color'), getComputedStyle(root).getPropertyValue('--tabbydock-accent')]);
	const [ink, accent] = await colours();
	await page.getByRole('link', { name: 'Theme' }).click();
	await settled(page);
	await pageOf(page, 'Theme').getByRole('button', { name: 'Dark' }).click();
	await expect.poll(async () => (await colours())[0]).not.toBe(ink);
	await pageOf(page, 'Theme').getByRole('button', { name: 'pink' }).click();
	await expect.poll(async () => (await colours())[1]).not.toBe(accent);
});

test('showcase: three desktops as its first layout, and the pages wear the colour of the one in front', async ({ page }) => {
	await open(page, 'showcase');
	expect(await Promise.all([strips(page, 'main'), strips(page, 'right')])).toEqual([['All films Forbidden Planet'], ['Watchlist Your ratings']]);
	const worn = (name: string) => () => pageOf(page, name).locator('html').evaluate(root => root.style.getPropertyValue('--accent'));
	const shell = () => page.locator('.tabbydock').evaluate(root => getComputedStyle(root).getPropertyValue('--tabbydock-accent'));
	await expect.poll(worn('All films')).toBe('#a78bfa');
	await expect.poll(shell).toBe('#a78bfa');
	await page.getByRole('navigation', { name: 'Desktops' }).getByRole('button', { name: /^Thinking machines/ }).click();
	await settled(page);
	expect(await Promise.all([strips(page, 'main'), strips(page, 'bottom')])).toEqual([['Colossus: The Forbin Project', '2001: A Space Odyssey Blade Runner The Matrix'], ['Timeline']]);
	await expect.poll(worn('Timeline')).toBe('#3ddbb4');
	await expect.poll(shell).toBe('#3ddbb4');
	// Two films of one year stand over the same year of the timeline
	await expect(pageOf(page, 'Timeline').locator('li', { hasText: '1968' }).getByRole('link')).toHaveCount(2);
});

test('showcase: Look and feel changes the shell and every page at once, and is kept', async ({ page }) => {
	await open(page, 'showcase');
	await page.getByRole('link', { name: 'Look and feel' }).click();
	await settled(page);
	const look = pageOf(page, 'Look and feel');
	const shell = (name: string) => () => page.locator('.tabbydock').evaluate((root, name) => getComputedStyle(root).getPropertyValue(name), name);
	const ground = () => pageOf(page, 'All films').locator('body').evaluate(body => getComputedStyle(body).backgroundColor);
	const scheme = () => pageOf(page, 'All films').locator('html').evaluate(root => getComputedStyle(root).colorScheme);
	const dark = await ground();
	expect(await scheme()).toBe('dark');

	await look.getByText('Light', { exact: true }).click();
	await expect.poll(scheme).toBe('light');
	await expect.poll(ground).not.toBe(dark);
	await expect.poll(() => page.locator('.tabbydock').evaluate(root => getComputedStyle(root).colorScheme)).toBe('light');

	// A style brings its shape, which is then changed by itself
	await expect.poll(shell('--tabbydock-radius')).toBe('12px');
	await look.getByText('Console', { exact: true }).click();
	await expect.poll(shell('--tabbydock-radius')).toBe('0px');
	await expect(look.getByLabel('Corners')).toHaveValue('0');
	await look.getByLabel('Corners').fill('20');
	await expect.poll(shell('--tabbydock-radius')).toBe('20px');

	await page.reload();
	await settled(page);
	await expect.poll(scheme).toBe('light');
	await expect.poll(shell('--tabbydock-radius')).toBe('20px');
	await expect(look.getByRole('radio', { name: /^Console/ })).toBeChecked();

	await look.getByRole('button', { name: 'The look as it came' }).click();
	await expect.poll(scheme).toBe('dark');
	await expect.poll(ground).toBe(dark);
	await expect.poll(shell('--tabbydock-radius')).toBe('12px');
});

/** The browsers share the example's server: each rates and keeps a film of its own, so that none undoes what another did */
const OWN = { chromium: ['alien', 'Alien'], firefox: ['moon', 'Moon'], webkit: ['gattaca', 'Gattaca'] } as const;

test('showcase: a film is rated and kept for later, and the lists and the menu follow', async ({ page, browserName }) => {
	const [slug, title] = OWN[browserName];
	await open(page, 'showcase', '/films/' + slug);
	const film = pageOf(page, title);
	const [watchlist, rated] = [pageOf(page, 'Watchlist'), pageOf(page, 'Your ratings')];
	await tab(page, 'Your ratings').click();
	await settled(page);
	await expect(rated.getByRole('link', { name: title }).getByRole('img', { name: '4 of 5' })).toBeVisible();

	await film.getByRole('button', { name: '5 of 5' }).click();
	await expect(film.getByRole('button', { name: '5 of 5' })).toHaveAttribute('aria-pressed', 'true');
	await expect(rated.getByRole('link', { name: title }).getByRole('img', { name: '5 of 5' })).toBeVisible();

	await expect(watchlist.getByRole('link', { name: title })).toHaveCount(0);
	await film.getByRole('button', { name: 'Add to watchlist' }).click();
	await expect(film.getByRole('button', { name: 'On your watchlist' })).toBeVisible();
	await expect(watchlist.getByRole('link', { name: title })).toHaveCount(1);
	// Six wait as the example starts
	await expect.poll(async () => Number((await page.getByRole('link', { name: /^Watchlist/ }).textContent())!.match(/\d+/)?.[0])).toBeGreaterThan(6);
});

test('showcase: play gives no signal, and the palette finds a film and changes the language of the shell', async ({ page }) => {
	await open(page, 'showcase', '/watch/solaris');
	const player = pageOf(page, 'Solaris');
	const signal = player.getByRole('img', { name: 'No signal' });
	await expect(signal).toBeHidden();
	await player.getByRole('checkbox', { name: 'Play' }).check({ force: true });
	await expect(signal).toBeVisible();
	// The snow is drawn: a dot of it is there
	await expect.poll(() => player.locator('.snow').evaluate((snow: HTMLCanvasElement) => snow.getContext('2d')!.getImageData(9, 9, 1, 1).data[3])).toBe(255);
	await player.getByRole('checkbox', { name: 'Play' }).uncheck({ force: true });
	await expect(signal).toBeHidden();

	await page.getByRole('button', { name: 'Search' }).first().click();
	await page.getByRole('combobox').fill('tark');
	await page.getByRole('option', { name: /Stalker/ }).click();
	await expect(tab(page, 'Stalker')).toBeVisible();
	await page.getByRole('button', { name: 'Search' }).first().click();
	// The command is there at once, and the list is drawn again when the search answers: it is chosen after that
	const answered = page.waitForResponse(response => response.url().endsWith('/search.json?q=spanish'));
	await page.getByRole('combobox').fill('spanish');
	await answered;
	await page.getByRole('option', { name: /English or Spanish/ }).click();
	await expect(page.getByRole('button', { name: 'Buscar' }).first()).toBeVisible();
});

test('the examples refuse a form that is not sent from their own pages', async ({ request }) => {
	for (const address of [at('page', '/letters'), at('tabler', '/jobs/1040'), at('showcase', '/films/alien/list')])
		for (const headers of [undefined, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }])
			expect((await request.post(address, { headers, form: { text: 'x', state: 'Ready' }, maxRedirects: 0 })).status()).toBe(403);
});
