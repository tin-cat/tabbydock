/** A screen chosen in the menu opens in the tab the one before it opened in, while nothing has been done there */
import type { Page } from '@playwright/test';
import { button, expect, openDesk, screen, settled, tabs, test } from './shared.ts';

const MENU = [{ items: [
	{ title: 'Home', address: '/desk/' },
	{ title: 'A', address: '/desk/a' },
	{ title: 'B', address: '/desk/b' },
	{ title: 'Long', address: '/desk/long' },
	{ title: 'Form', address: '/desk/form' },
] }];

const inMenu = (page: Page, name: string) => page.locator('.tabbydock-rail').getByRole('link', { name, exact: true });
/** The tabs in their order, with a star after one the next screen of the menu opens in */
const names = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).dock.state.tabs.map((each: any) => each.title + (each.isReusable ? '*' : '')));

async function choose(page: Page, name: string): Promise<void> {
	await inMenu(page, name).click();
	await expect(screen(page).locator('h1, body').first()).toBeVisible();
	await settled(page);
}

test('the next screen of the menu opens in the tab of the one before, which a step back returns to, and that step keeps the tab', async ({ page }) => {
	await openDesk(page, '/desk/', { menu: MENU });
	// The tab that was there was not opened from the menu
	expect(await names(page)).toEqual(['Home']);

	await choose(page, 'A');
	expect(await names(page)).toEqual(['Home', 'A*']);
	await expect(page.locator('.tabbydock-tab.is-reusable')).toHaveText('A');
	await expect(page.locator('.tabbydock-tab.is-reusable .tabbydock-tab-title')).toHaveCSS('font-style', 'italic');
	await expect(button(page, 'Back')).toBeDisabled();

	await choose(page, 'B');
	await choose(page, 'Long');
	expect(await names(page)).toEqual(['Home', 'Long*']);
	await expect(screen(page).locator('#end')).toBeAttached();

	await button(page, 'Back').click();
	await expect(screen(page).locator('#a')).toBeVisible();
	await settled(page);
	expect(await names(page)).toEqual(['Home', 'B']);
	await expect(page.locator('.tabbydock-tab.is-reusable')).toHaveCount(0);

	await choose(page, 'Long');
	expect(await names(page)).toEqual(['Home', 'B', 'Long*']);
	// A screen that is open is shown where it is, as ever
	await choose(page, 'B');
	expect(await names(page)).toEqual(['Home', 'B', 'Long*']);
	await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
});

test('a tab something was pressed in, typed in or followed in is kept, and the next screen has a tab of its own', async ({ page }) => {
	await openDesk(page, '/desk/', { menu: MENU });

	await choose(page, 'A');
	await screen(page).locator('body').click();
	await expect.poll(() => names(page)).toEqual(['Home', 'A']);

	// Typed with no press of the pointer
	await choose(page, 'Form');
	expect(await names(page)).toEqual(['Home', 'A', 'Form*']);
	await screen(page).locator('input').fill('x');
	await expect.poll(() => names(page)).toEqual(['Home', 'A', 'Form']);

	// A link followed with the keys
	await choose(page, 'B');
	expect(await names(page)).toEqual(['Home', 'A', 'Form', 'B*']);
	await screen(page).locator('#a').press('Enter');
	await expect(screen(page).getByRole('button', { name: 'Greet' })).toBeVisible();
	await settled(page);
	expect(await names(page)).toEqual(['Home', 'A', 'Form', 'A']);

	await choose(page, 'Long');
	expect(await names(page)).toEqual(['Home', 'A', 'Form', 'A', 'Long*']);
});

test('a screen asked for in a tab of its own, with Ctrl, has one and leaves the tab in front as it was', async ({ page }) => {
	await openDesk(page, '/desk/', { menu: MENU });
	await choose(page, 'A');
	await inMenu(page, 'B').click({ modifiers: ['ControlOrMeta'] });
	await settled(page);
	expect(await names(page)).toEqual(['Home', 'A*', 'B']);

	await choose(page, 'Long');
	expect(await names(page)).toEqual(['Home', 'Long*', 'B']);
});

test('a screen that had not arrived when the next one was chosen leaves nothing to step back to', async ({ page }) => {
	await openDesk(page, '/desk/', { menu: MENU });
	let free = (): void => {};
	const held = new Promise<void>(resolve => free = resolve);
	await page.route('**/desk/a', async route => {
		await held;
		await route.continue();
	});
	await inMenu(page, 'A').click();
	await expect.poll(() => names(page)).toEqual(['Home', 'A*']);
	await choose(page, 'B');
	expect(await names(page)).toEqual(['Home', 'B*']);
	await expect(button(page, 'Back')).toBeDisabled();
	free();
	await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('with the option off, each screen of the menu has a tab of its own', async ({ page }) => {
	await openDesk(page, '/desk/', { menu: MENU, reuseTabs: false });
	await choose(page, 'A');
	await choose(page, 'B');
	expect(await names(page)).toEqual(['Home', 'A', 'B']);
});
