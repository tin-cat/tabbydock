/** Options that are asked for again while the shell is open: who may say so, what is taken, and what stays */
import type { Page } from '@playwright/test';
import { expect, openDesk, openTabs, pageOf, settled, shownTab, tab, tabs, test } from './shared.ts';

const FRESH = { version: '2', name: 'Fresh', menu: [{ items: [{ title: 'Fresh one', address: '/desk/b' }] }], texts: { search: 'Buscar' } };
const rail = (page: Page) => page.getByRole('navigation', { name: 'Menu' });

/** What the application answers when its options are asked for again, from now on */
async function answerWith(page: Page, fresh: unknown): Promise<void> {
	await page.context().addCookies([{ name: 'fresh', value: encodeURIComponent(JSON.stringify(fresh)), url: new URL('/', page.url()).href }]);
}

/** How many times the options were asked for */
function countAsked(page: Page): () => number {
	let asked = 0;
	page.context().on('request', request => {
		if (new URL(request.url()).pathname === '/desk/options.json')
			asked++;
	});
	return () => asked;
}

/** The errors the shell tells the application of */
async function hearErrors(page: Page): Promise<() => Promise<string[]>> {
	await page.evaluate(() => {
		const told: string[] = (window as any).told = [];
		(window as any).dock.on('error', (error: unknown) => told.push(String(error)));
	});
	return () => page.evaluate(() => (window as any).told as string[]);
}

/** Leaves something in the page of a tab that is gone when the page is loaded again */
const mark = (page: Page, name: string): Promise<void> => pageOf(page, name).locator('body').evaluate(body => void (body.dataset.kept = 'yes'));
const isKept = (page: Page, name: string): Promise<boolean> => pageOf(page, name).locator('body').evaluate(body => body.dataset.kept === 'yes');

test('a page made with other options has the shell ask for them again, once, and the pages stay', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json', version: '1' });
	const asked = countAsked(page);
	await openTabs(page, ['/desk/a']);
	await mark(page, 'A');
	await answerWith(page, FRESH);

	// One made with the options the shell has asks for nothing
	await openTabs(page, ['/desk/made?version=1']);
	await expect(rail(page).getByRole('link', { name: 'Letter A' })).toBeVisible();
	expect(asked()).toBe(0);

	await openTabs(page, ['/desk/made?version=2']);
	await expect(rail(page).getByRole('link', { name: 'Fresh one' })).toBeVisible();
	await expect(rail(page).getByRole('link', { name: 'Letter A' })).toHaveCount(0);
	await expect(rail(page).getByRole('button', { name: 'Buscar' })).toBeVisible();
	await expect(page).toHaveTitle(/Fresh$/);
	await expect(tabs(page)).toHaveText(['Home', 'A', 'Made', 'Made']);
	expect(await isKept(page, 'A')).toBe(true);
	expect(asked()).toBe(1);

	// The shell has those now: another page made with them asks for nothing
	await openTabs(page, ['/desk/made?version=2']);
	await settled(page);
	expect(asked()).toBe(1);
});

test('a page says it with an empty mark or from its script, and hands nothing over', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json' });
	const asked = countAsked(page);
	await answerWith(page, FRESH);
	await openTabs(page, ['/desk/stale']);
	await expect(rail(page).getByRole('link', { name: 'Fresh one' })).toBeVisible();
	expect(asked()).toBe(1);

	await answerWith(page, { menu: [{ items: [{ title: 'Later one', address: '/desk/b' }] }] });
	await openTabs(page, ['/desk/says']);
	await pageOf(page, 'Says').locator('#say').click();
	await expect(rail(page).getByRole('link', { name: 'Later one' })).toBeVisible();
	expect(asked()).toBe(2);

	// A message written by hand, with a menu of its own in it: the menu is still the application's
	await answerWith(page, { menu: [{ items: [{ title: 'Last one', address: '/desk/b' }] }] });
	await pageOf(page, 'Says').locator('body').evaluate(() => window.parent.postMessage({
		tabbydock: 'page', page: (window as any)[Symbol.for('tabbydock.page')], type: 'refresh', menu: [{ items: [{ title: 'Its own', address: '/desk/b' }] }],
	}, window.location.origin));
	await expect(rail(page).getByRole('link', { name: 'Last one' })).toBeVisible();
	await expect(rail(page).getByRole('link', { name: 'Its own' })).toHaveCount(0);
});

test('asked many times at once, the shell asks once, and once more after', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json' });
	const asked = countAsked(page);
	await answerWith(page, FRESH);
	await page.evaluate(() => Promise.all(Array.from({ length: 6 }, () => (window as any).dock.refresh())));
	await expect(rail(page).getByRole('link', { name: 'Fresh one' })).toBeVisible();
	expect(asked()).toBe(2);
});

test('options that cannot be had, or are not right, leave the shell as it was and are told of', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json' });
	const told = await hearErrors(page);
	const refresh = (): Promise<string> => page.evaluate(() => (window as any).dock.refresh().then(() => 'taken', (error: unknown) => String(error)));

	// The application answers with an error, then with a menu that is no menu
	expect(await refresh()).toContain('answered 500');
	await answerWith(page, { name: 'Other', menu: 'Orders' });
	expect(await refresh()).toContain('"menu"');
	await expect(rail(page).getByRole('link', { name: 'Letter A' })).toBeVisible();
	await expect(page).toHaveTitle(/Desk$/);

	// What is set once is not taken, and the rest is
	await answerWith(page, { name: 'Other', home: '/desk/b', scope: '/' });
	expect(await refresh()).toBe('taken');
	await expect(page).toHaveTitle(/Other$/);
	expect(await told()).toEqual([expect.stringContaining('home, scope')]);
	await page.keyboard.press('Alt+t');
	await expect(shownTab(page)).toHaveText('Home');

	// Nor is what the shell does not know, which is told of as what it is
	await answerWith(page, { name: 'Another', menus: [], own: { lang: 'es' } });
	expect(await refresh()).toBe('taken');
	await expect(page).toHaveTitle(/Another$/);
	expect((await told())[1]).toContain('not options of the shell: menus, own');

	// A page that asks is told of the same way, since nobody waits for its answer
	await answerWith(page, []);
	await openTabs(page, ['/desk/stale']);
	await expect.poll(told).toHaveLength(3);
	expect((await told())[2]).toContain('not an object');
});

test('options left out of an answer stay as they were, and one that is named is taken whole', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json', texts: { search: 'Buscar', actions: { palette: 'Buscar' } } });
	const told = await hearErrors(page);
	await answerWith(page, { name: 'Other' });
	await page.evaluate(() => (window as any).dock.refresh());
	await expect(page).toHaveTitle(/Other$/);
	await expect(rail(page).getByRole('link', { name: 'Letter A' })).toBeVisible();
	await expect(rail(page).getByRole('button', { name: 'Buscar' })).toBeVisible();
	// Given as functions when the shell was made, which no JSON can name
	await page.keyboard.press('Control+k');
	await page.keyboard.type('bell');
	const palette = page.getByRole('dialog', { name: 'Buscar' });
	await expect(palette.getByRole('option', { name: 'Ring the bell' })).toBeVisible();
	await expect(palette.getByRole('option', { name: 'Found bell' })).toBeVisible();
	await page.keyboard.press('Escape');

	// The words not in it are in English again, and an empty menu is no menu
	await answerWith(page, { texts: { actions: { newTab: 'Pestaña nueva' } }, menu: [] });
	await page.evaluate(() => (window as any).dock.refresh());
	await expect(rail(page)).toHaveCount(0);
	await page.keyboard.press('Control+k');
	await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
	expect(await told()).toEqual([]);
});

test('a shell with nowhere to ask says so, and one cannot be told to ask another site', async ({ page }) => {
	await openDesk(page);
	expect(await page.evaluate(() => (window as any).dock.refresh().catch((error: unknown) => String(error)))).toContain('no `refresh`');
	expect(await page.evaluate(() => {
		try {
			(window as any).Tabbydock.createTabbydock(document.createElement('div'), { home: '/desk/', scope: '/desk/', refresh: 'https://elsewhere.example/options.json' });
			return 'made';
		}
		catch (error) {
			return String(error);
		}
	})).toContain('not an address of this site');
	expect(await page.evaluate(() => {
		try {
			(window as any).dock.update({ home: '/desk/b' });
			return 'taken';
		}
		catch (error) {
			return String(error);
		}
	})).toContain('set once, when the shell is made: home');
});

test('when what the pages were made with is another, they are loaded again: not one with work in it, nor the one that said so', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json', version: '1', pagesVersion: 'en' });
	await openTabs(page, ['/desk/a', '/desk/form']);
	await openTabs(page, ['/desk/b'], { area: 'right' });
	await openTabs(page, ['/desk/view'], { area: 'bottom', single: true });
	await tab(page, 'Form').click();
	for (const name of ['B', 'View', 'Form'])
		await mark(page, name);
	// By its address: with work in it, its tab is called another way
	const form = page.frames().find(frame => frame.parentFrame() && frame.url().endsWith('/desk/form'))!;
	await form.locator('input').fill('Half written');
	const made: string[] = [];
	page.on('request', request => void (new URL(request.url()).pathname === '/desk/made' && made.push(request.url())));

	// The same pages, new options: nothing is loaded again
	await answerWith(page, { ...FRESH, pagesVersion: 'en' });
	await openTabs(page, ['/desk/made?version=2']);
	await expect(rail(page).getByRole('link', { name: 'Fresh one' })).toBeVisible();
	expect(await isKept(page, 'B')).toBe(true);

	await answerWith(page, { version: '3', pagesVersion: 'es' });
	await mark(page, 'Made');
	await openTabs(page, ['/desk/made?version=3']);
	// On screen, and a view wherever it is: now
	await expect(pageOf(page, 'B').locator('body:not([data-kept])')).toBeAttached();
	await expect(pageOf(page, 'View').locator('body:not([data-kept])')).toBeAttached();
	await settled(page);
	// Out of sight: when they are shown. With work in it: never
	const state = (): Promise<Record<string, boolean>> => page.evaluate(() => Object.fromEntries((window as any).dock.state.tabs.map((each: any) => [each.title + (each.isShown ? ', shown' : ''), each.isAsleep])));
	expect(await state()).toEqual({ Home: true, A: true, Form: false, Made: true, 'Made, shown': false, 'B, shown': false, 'View, shown': false });
	expect(await form.locator('body').evaluate(body => body.dataset.kept)).toBe('yes');
	await expect(form.locator('input')).toHaveValue('Half written');
	// The page that said so was made after the change: it is asked for once
	expect(made.filter(address => address.endsWith('version=3'))).toHaveLength(1);
});

test('the palette stays open with what was typed, and the keys where they were', async ({ page }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json' });
	await answerWith(page, FRESH);
	await page.keyboard.press('Control+k');
	const palette = page.getByRole('dialog', { name: 'Search' });
	await page.keyboard.type('fresh');
	await expect(palette.getByRole('option')).toHaveCount(0);
	await page.evaluate(() => (window as any).dock.refresh());
	await expect(palette.getByRole('option', { name: 'Fresh one' })).toBeVisible();
	await expect(palette.getByRole('combobox')).toHaveValue('fresh');
	await expect(palette.getByRole('combobox')).toBeFocused();
	await page.keyboard.press('Escape');

	await tab(page, 'Home').focus();
	await page.evaluate(() => (window as any).dock.refresh());
	await expect(tab(page, 'Home')).toBeFocused();
	await pageOf(page, 'Home').locator('#typed').focus();
	await page.evaluate(() => (window as any).dock.refresh());
	await expect(pageOf(page, 'Home').locator('#typed')).toBeFocused();
});

test('the other shells of the session are told, and ask for themselves', async ({ page, context }) => {
	await openDesk(page, '/desk/', { refresh: '/desk/options.json', version: '1' });
	const other = await context.newPage();
	await other.goto('/desk/a');
	await expect(tabs(other).first()).toBeVisible();
	await answerWith(page, FRESH);
	await openTabs(page, ['/desk/made?version=2']);
	await expect(rail(other).getByRole('link', { name: 'Fresh one' })).toBeVisible();
	await expect(rail(page).getByRole('link', { name: 'Fresh one' })).toBeVisible();
});

test('with no build step, the options can be the value of the attribute, escaped as any attribute is', async ({ page }) => {
	await page.goto('/written');
	await expect(shownTab(page)).toHaveText('Home');
	await expect(page).toHaveTitle('Home - </script>');
});
