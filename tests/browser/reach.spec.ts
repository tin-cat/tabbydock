/** The palette, the windows of a session, and the narrow screen */
import type { Page } from '@playwright/test';
import { button, drag, expect, openDesk, openTabs, pageOf, settled, shownTab, strips, tab, tabs, test } from './shared.ts';

/** What is clicked closes its window, so the click may never be answered: the shell closing is what says it was done */
async function closing(page: Page, click: Promise<void>): Promise<void> {
	click.catch(() => {});
	await page.waitForEvent('close');
}
const palette = (page: Page) => page.getByRole('dialog', { name: 'Search' });

/** The first window has heard what the other holds: from then on it waits for the lock the other has while it is open */
const known = (page: Page): Promise<void> => expect.poll(() => page.evaluate(async () =>
	(await navigator.locks.query()).pending!.filter(lock => lock.name!.startsWith('tabbydock:')).length)).toBe(1);

test('the palette finds tabs, screens, commands and what the application finds, from inside a page', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await pageOf(page, 'A').locator('h1').click();
	await page.keyboard.press('Control+k');
	await expect(palette(page).getByRole('combobox')).toBeFocused();
	await page.keyboard.type('first');
	await expect(palette(page).getByRole('option')).toContainText(['Letter A', 'Found first']);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(shownTab(page)).toHaveText('Long');

	await page.keyboard.press('Control+k');
	await page.keyboard.type('home');
	await page.keyboard.press('Enter');
	await expect(shownTab(page)).toHaveText('Home');
	await expect(tabs(page)).toHaveCount(3);

	await page.keyboard.press('Control+k');
	await page.keyboard.type('hidden');
	await page.keyboard.press('Control+Enter');
	await expect(tabs(page)).toHaveText(['Home', 'A', 'Long', 'B']);
	await expect(shownTab(page)).toHaveText('Home');

	await page.keyboard.press('Control+k');
	await page.keyboard.type('bell');
	await page.keyboard.press('Enter');
	await expect(page.locator('body')).toHaveAttribute('data-rung', 'yes');
});

test('a search that fails is told to the application, and the palette goes on', async ({ page }) => {
	await openDesk(page);
	await page.evaluate(() => (window as any).dock.on('error', (error: Error) => document.body.dataset.error = error.message));
	await page.keyboard.press('Control+k');
	await page.keyboard.type('fail');
	await expect(page.locator('body')).toHaveAttribute('data-error', 'no');
	await expect(palette(page).getByText('Nothing found')).toBeVisible();
});

test('a tab goes to a window of its own with its history, is found from the first one, and comes back', async ({ page, context }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/b']);
	await pageOf(page, 'B').locator('#a').click();
	await expect(shownTab(page)).toHaveText('A');
	await settled(page);
	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await expect(tabs(other)).toHaveText(['A']);
	await expect(tabs(page)).toHaveText(['Home']);
	await expect(other.locator('.tabbydock-rail')).toHaveCount(0);
	await button(other, 'Back').click();
	await expect(tabs(other)).toHaveText(['B']);

	// The first window knows what the other shows now, a moment later
	const findsB = () => expect(async () => {
		await page.keyboard.press('Control+k');
		await expect(palette(page)).toBeVisible();
		const there = await palette(page).getByRole('option', { name: 'B', exact: true }).count();
		await page.keyboard.press('Escape');
		expect(there).toBe(1);
	}).toPass({ timeout: 5000 });
	await findsB();

	// Both loaded again, they find each other
	await other.reload();
	await page.reload();
	await expect(tabs(other)).toHaveText(['B']);
	await expect(tabs(page)).toHaveText(['Home']);
	await findsB();

	await closing(other, button(other, 'Bring back to the main window').click());
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await settled(page);
	await expect(button(page, 'Forward')).toBeEnabled();
});

test('a window that this one did not open for its tabs is not heard', async ({ page, context }) => {
	await openDesk(page);
	const [stranger] = await Promise.all([context.waitForEvent('page'), page.evaluate(() => void window.open('/public', 'someone'))]);
	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await expect(tabs(other)).toHaveText(['Home']);
	const say = (who: Page, name: string) => who.evaluate(given => window.opener.postMessage({
		tabbydock: 'peer', type: 'back',
		saved: { version: 1, tabs: [{ id: given, title: given, history: ['/desk/' + given], position: 0 }], layout: { main: { columns: [{ id: 1, tabs: [given], shown: given, size: 1 }] } } },
	}, location.origin), name);
	await stranger.waitForLoadState();
	await say(stranger, 'a');
	// Heard after it, so that by then the first has been refused
	await say(other, 'b');
	const addresses = () => page.evaluate(() => (window as any).dock.state.tabs.map((each: { address: string }) => each.address));
	await expect.poll(addresses).toContain('/desk/b');
	expect(await addresses()).not.toContain('/desk/a');
});

test('a window has the tab it was opened with though its storage begins empty, and leaves nothing behind', async ({ page, context }) => {
	// As when a browser has not copied the storage of the first window by the time the other begins
	await context.addInitScript(() => {
		if (window.name.startsWith('tabbydock:') && window.top === window)
			sessionStorage.clear();
	});
	await openDesk(page);
	await openTabs(page, ['/desk/b']);
	await pageOf(page, 'B').locator('#a').click();
	await expect(shownTab(page)).toHaveText('A');
	await settled(page);
	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await button(other, 'Back').click();
	await expect(tabs(other)).toHaveText(['B']);
	expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.includes(':session:tabbydock:')))).toEqual([]);
});

test('the tabs of a window that is closed come back to the first one', async ({ page, context }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b']);
	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await expect(tabs(other)).toHaveText(['B']);
	await expect(tabs(page)).toHaveText(['Home', 'A']);
	await settled(other);
	await known(page);
	await other.close();
	await expect(tabs(page)).toHaveText(['Home', 'A', 'B']);
});

test('a view open in another window is shown there, and not opened again', async ({ page, context }) => {
	await openDesk(page);
	await page.getByRole('link', { name: 'The view' }).click();
	await expect(tab(page, 'View')).toBeVisible();
	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await expect(tabs(other)).toHaveText(['View']);
	await known(page);
	await page.getByRole('link', { name: 'The view' }).click();
	await expect(tabs(page)).toHaveText(['Home']);
	await expect(tabs(other)).toHaveText(['View']);
});

test('a narrow screen has every tab in one strip, a menu, no lines and no dragging; wide again, all is as it was', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	await page.setViewportSize({ width: 390, height: 700 });
	await expect(page.getByRole('separator')).toHaveCount(0);
	await expect(page.locator('.tabbydock-pane')).toHaveCount(1);
	await expect(page.locator('iframe:visible')).toHaveCount(1);
	await expect(tabs(page)).toHaveText(['Home', 'A', 'B']);
	await expect(page.locator('.tabbydock-bar').getByRole('button')).toHaveText(['Menu', 'New desktop', 'Search']);

	await tab(page, 'B').click();
	const [panel, whole] = [await page.getByRole('tabpanel', { name: 'B', exact: true }).boundingBox(), page.viewportSize()!];
	expect(panel!.width).toBe(whole.width);
	expect(panel!.height).toBeGreaterThan(whole.height * 0.8);

	await button(page, 'Menu').click();
	await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Home' }).click();
	await expect(shownTab(page)).toHaveText('Home');
	await drag(page, tab(page, 'Home'), 200, 400);
	await expect(tabs(page)).toHaveText(['Home', 'A', 'B']);

	await page.setViewportSize({ width: 1200, height: 700 });
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'A']);
	expect(await strips(page, 'bottom')).toEqual(['B']);
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
	await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
});

test('the words, the menu and the keys change while the shell is open, its pages untouched', async ({ page }) => {
	await openDesk(page);
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	await page.evaluate(() => (window as any).dock.update({
		texts: { actions: { newTab: 'Nueva pestaña' } }, menu: [{ items: [{ title: 'Inicio', address: '/desk/' }] }], shortcuts: { newTab: 'Own+Y', closeTab: null },
	}));
	await expect(button(page, 'Nueva pestaña')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
	await page.keyboard.press('Alt+w');
	await page.keyboard.press('Alt+y');
	await expect(tabs(page)).toHaveCount(2);
});

test('the shell tells the application what is open, and leaves nothing behind when it goes', async ({ page }) => {
	await openDesk(page);
	await page.evaluate(() => (window as any).dock.on('change', (state: any) => (window as any).last = state));
	await openTabs(page, ['/desk/b'], { area: 'right' });
	const last = await page.evaluate(() => (window as any).last);
	expect(last.tabs.map((each: any) => [each.title, each.area])).toEqual([['Home', 'main'], ['B', 'right']]);
	await page.evaluate(() => (window as any).dock.destroy());
	await expect(page.locator('#shell')).toBeEmpty();
	await page.keyboard.press('Control+k');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});
