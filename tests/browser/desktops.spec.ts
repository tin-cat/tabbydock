/** Several arrangements in one shell, and the tabs that ask to be looked at */
import type { Locator, Page } from '@playwright/test';
import { button, drag, expect, openDesk, openTabs, pageOf, screen, settled, shownTab, strips, tab, tabs, test } from './shared.ts';

const list = (page: Page): Locator => page.getByRole('navigation', { name: 'Desktops' });
const desktops = (page: Page): Locator => list(page).locator('.tabbydock-desktop');
const desktop = (page: Page, name: string | RegExp): Locator => list(page).getByRole('button', { name, exact: true });
/** A desktop by its place: with no name of its own, it is called by it */
const at = (page: Page, place: number): Locator => desktops(page).nth(place - 1);
const run = (page: Page, action: string): Promise<void> => page.evaluate(name => (window as any).dock.run(name), action);
const state = (page: Page): Promise<any> => page.evaluate(() => (window as any).dock.state);
/** The page of the first tab opened at an address, whatever its tab is marked with */
const pageAt = (page: Page, address: string): Locator => page.locator(`iframe[src="${address}"]`).first().contentFrame().locator('body');
const asks = (page: Page, address: string, value: boolean | number): Promise<void> =>
	pageAt(page, address).evaluate((_, asked) => (window as any).TabbydockPage.setAttention(asked), value);

test('one desktop alone is not named, and with more each keeps its tabs loaded as they were', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	await expect(list(page).getByRole('button')).toHaveCount(1);
	await tab(page, 'Home').click();

	await button(page, 'New desktop').click();
	await expect(desktops(page)).toHaveText(['Desktop 1', 'Desktop 2']);
	await expect(at(page, 2)).toHaveAttribute('aria-current', 'true');
	await expect(tabs(page)).toHaveText(['Home']);
	await openTabs(page, ['/desk/b']);

	await at(page, 1).click();
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'A']);
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
	// The keys are in the page last worked in there
	await expect.poll(() => pageOf(page, 'Home').locator('body').evaluate(() => document.hasFocus())).toBe(true);
	await page.keyboard.press('Alt+g');
	await expect(shownTab(page)).toHaveText('B');
	await expect(page).toHaveURL(/\/desk\/b$/);
	await page.keyboard.press('Alt+Shift+G');
	await expect(tabs(page)).toHaveText(['Home', 'A']);
});

test('a key goes back to the last desktop, and there again, whatever is between them; a closed one is passed over', async ({ page }) => {
	await openDesk(page);
	const current = list(page).locator('[aria-current=true]');
	await run(page, 'newDesktop');
	await run(page, 'newDesktop');
	await settled(page);
	await at(page, 1).click();
	for (const name of ['3', '1', '3']) {
		await page.keyboard.press('Alt+Shift+L');
		await expect(current).toHaveText('Desktop ' + name);
	}
	// Left in this order: 1, 3 and now 2. With 3 closed, the last one is 1
	await at(page, 2).click();
	await at(page, 3).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Close this desktop' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Close it' }).click();
	await expect(desktops(page)).toHaveText(['Desktop 1', 'Desktop 2']);
	await page.keyboard.press('Alt+Shift+L');
	await expect(current).toHaveText('Desktop 1');
});

test('the desktops come back after a reload, the one on the screen too, and only its pages are loaded', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await run(page, 'newDesktop');
	await openTabs(page, ['/desk/b']);
	await page.reload();
	await expect(desktops(page)).toHaveText(['Desktop 1', 'Desktop 2']);
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await settled(page);
	await expect(page.locator('iframe')).toHaveCount(1);
	await at(page, 1).click();
	await expect(shownTab(page)).toHaveText('A');
	await expect(screen(page).locator('h1')).toHaveText('A');
});

test('a tab goes to another desktop by its menu and by dragging it onto the name, its page not loaded again', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b']);
	await run(page, 'newDesktop');
	await at(page, 1).click();
	await screen(page).locator('body').evaluate(() => (window as any).same = true);

	const name = (await at(page, 2).boundingBox())!;
	await drag(page, tab(page, 'B'), name.x + name.width / 2, name.y + name.height / 2, false);
	await expect(page.locator('.tabbydock-landing')).toBeVisible();
	await expect.poll(async () => Math.round((await page.locator('.tabbydock-landing').boundingBox())!.width)).toBe(Math.round(name.width));
	await page.mouse.up();
	await expect(tabs(page)).toHaveText(['Home', 'A']);
	await expect(at(page, 1)).toHaveAttribute('aria-current', 'true');
	await at(page, 2).click();
	await expect(shownTab(page)).toHaveText('B');
	expect(await screen(page).locator('body').evaluate(() => (window as any).same)).toBe(true);

	// On the name of its own nothing changes; on the "+", it has a new one
	const own = (await at(page, 2).boundingBox())!;
	await drag(page, tab(page, 'B'), own.x + own.width / 2, own.y + own.height / 2);
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	const plus = (await list(page).getByRole('button', { name: 'New desktop' }).boundingBox())!;
	await drag(page, tab(page, 'B'), plus.x + plus.width / 2, plus.y + plus.height / 2);
	await expect(desktops(page)).toHaveText(['Desktop 1', 'Desktop 2', 'Desktop 3']);
	await expect(tabs(page)).toHaveText(['Home']);

	await page.keyboard.press('Alt+Shift+M');
	await page.getByRole('menuitem', { name: 'Desktop 3', exact: true }).press('Enter');
	// With no tab left the keys are the shell's, and not of the page that went
	await expect(tabs(page)).toHaveCount(0);
	await page.keyboard.press('Alt+t');
	await expect(tabs(page)).toHaveText(['Home']);
	await at(page, 3).click();
	await expect(tabs(page)).toHaveText(['B', 'Home']);
});

test('a view is open once in all of them, and a screen of the menu opens in the one on the screen', async ({ page }) => {
	await openDesk(page);
	await page.getByRole('link', { name: 'The view' }).click();
	await page.getByRole('link', { name: /^Letter A/ }).click();
	await expect(shownTab(page)).toHaveText(['A', 'View']);
	await run(page, 'newDesktop');
	await page.getByRole('link', { name: /^Letter A/ }).click();
	await expect(tabs(page)).toHaveText(['Home', 'A']);
	await page.getByRole('link', { name: 'The view' }).click();
	await expect(at(page, 1)).toHaveAttribute('aria-current', 'true');
	expect((await state(page)).tabs.filter((each: any) => each.title === 'View')).toHaveLength(1);
	// And the search finds what is in another, and goes there
	await page.keyboard.press('Control+k');
	await page.getByRole('option', { name: /Home.*Desktop 2: / }).click();
	await expect(at(page, 2)).toHaveAttribute('aria-current', 'true');
	await expect(shownTab(page)).toHaveText('Home');
});

test('a desktop is given a name, and asks before it closes with its tabs, which can be opened again', async ({ page }) => {
	await openDesk(page);
	await run(page, 'newDesktop');
	await openTabs(page, ['/desk/form']);
	await pageOf(page, 'Form').getByRole('textbox').fill('something');
	// Pressed again, the one on the screen opens its menu
	await at(page, 2).click();
	await page.getByRole('menuitem', { name: 'Rename this desktop' }).click();
	await expect(page.getByRole('textbox', { name: 'Name of the desktop' })).toBeFocused();
	await page.keyboard.type('Orders');
	await page.keyboard.press('Enter');
	await expect(desktop(page, 'Orders (unsaved work)')).toBeVisible();
	// With its name taken away it is called by its place again
	await run(page, 'renameDesktop');
	await page.keyboard.press('Backspace');
	await page.keyboard.press('Enter');
	await expect(desktop(page, 'Desktop 2 (unsaved work)')).toBeVisible();
	await run(page, 'renameDesktop');
	await page.keyboard.type('Orders');
	await page.keyboard.press('Enter');
	await expect(desktop(page, 'Orders (unsaved work)')).toBeVisible();

	await run(page, 'closeDesktop');
	const question = page.getByRole('dialog', { name: 'Close Orders?' });
	await expect(question).toContainText('closed with it: 2. There is unsaved work');
	await question.getByRole('button', { name: 'Cancel' }).click();
	await expect(tabs(page)).toHaveText(['Home', 'Form (unsaved work)']);
	await run(page, 'closeDesktop');
	await question.getByRole('button', { name: 'Close it' }).click();
	await expect(desktops(page)).toHaveCount(0);
	await expect(tabs(page)).toHaveText(['Home']);
	await run(page, 'reopenTab');
	await expect(tabs(page)).toHaveText(['Home', 'Form']);
});

test('a saved layout opens in a new desktop, with its name, and has the view that was in another', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await page.getByRole('link', { name: 'The view' }).click();
	await page.evaluate(() => (window as any).dock.saveLayout('Side by side'));
	await button(page, 'Saved layouts').click();
	await page.getByRole('button', { name: 'Open the layout Side by side in a new desktop' }).click();
	await expect(desktops(page)).toHaveText(['Desktop 1', 'Side by side']);
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'A']);
	await expect.poll(() => strips(page, 'bottom')).toEqual(['View']);
	await at(page, 1).click();
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'A']);
	await expect.poll(() => strips(page, 'bottom')).toEqual([]);
	// In place of the tabs here, the other desktop has all of its own but the view
	expect(await page.evaluate(() => (window as any).dock.openLayout('Side by side'))).toBe(true);
	await expect.poll(() => strips(page, 'bottom')).toEqual(['View']);
	expect((await state(page)).tabs.map((each: any) => [each.desktop, each.title])).toEqual([[1, 'Home'], [1, 'A'], [1, 'View'], [2, 'Home'], [2, 'A']]);
});

test('a page of a desktop out of sight opens its tabs there, and does not bring it on the screen', async ({ page }) => {
	await openDesk(page, '/desk/b');
	const frame = page.frames().find(each => each.url().endsWith('/desk/b') && each !== page.mainFrame())!;
	await run(page, 'newDesktop');
	await settled(page);
	await frame.evaluate(() => (window as any).TabbydockPage.open('/desk/a'));
	await expect.poll(async () => (await state(page)).tabs.map((each: any) => [each.desktop, each.title])).toEqual([[1, 'B'], [1, 'A'], [2, 'Home']]);
	await expect(tabs(page)).toHaveText(['Home']);
	await expect.poll(() => pageOf(page, 'Home').locator('body').evaluate(() => document.hasFocus())).toBe(true);
});

test('a tab that asks to be looked at is marked, and so is its desktop, until its page says it is over', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	const [home, a] = [page.getByRole('tab', { name: 'Home' }), page.getByRole('tab', { name: /^A/ })];
	await asks(page, '/desk/', true);
	await expect(home).toHaveAccessibleName('Home (needs attention)');
	await expect(home.locator('.tabbydock-attention')).toBeVisible();
	await expect(page.locator('[aria-live]')).toHaveText('Home needs attention');
	await asks(page, '/desk/a', 120);
	await expect(a).toHaveAccessibleName('A (needs attention: 120)');
	await expect(a.locator('.tabbydock-attention')).toHaveText('99+');

	await run(page, 'newDesktop');
	await settled(page);
	await expect(at(page, 1)).toHaveAccessibleName('Desktop 1 (needs attention: 120)');
	// The key goes to it wherever it is; having been seen does not end it
	await page.keyboard.press('Alt+Shift+A');
	await expect(at(page, 1)).toHaveAttribute('aria-current', 'true');
	await expect(home).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('Alt+Shift+A');
	await expect(a).toHaveAttribute('aria-selected', 'true');
	await a.click();
	await asks(page, '/desk/a', 0);
	await expect(a).toHaveAccessibleName('A');
	await expect(at(page, 1)).toHaveAccessibleName('Desktop 1 (needs attention)');
	await pageAt(page, '/desk/').evaluate(() => window.location.assign('/desk/b'));
	await expect(at(page, 1)).toHaveAccessibleName('Desktop 1');
	expect((await state(page)).desktops.map((each: any) => [each.id, each.isCurrent, each.attention])).toEqual([[1, true, false], [2, false, false]]);
});

test('a mark in the HTML asks too, is kept for a tab that is not loaded, and the application asks for any tab', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/post'], { background: true });
	const post = page.getByRole('tab', { name: /^Post/ });
	await expect(post).toHaveAccessibleName('Post (needs attention: 3)');
	// Another title does not bring back what a script has ended; another mark says something new
	await asks(page, '/desk/post', false);
	await expect(post).toHaveAccessibleName('Post');
	await pageAt(page, '/desk/post').evaluate(() => void (document.title = 'Post, read'));
	await expect(post).toHaveAccessibleName('Post, read');
	await pageAt(page, '/desk/post').evaluate(() => document.querySelector('meta[name=tabbydock-attention]')!.setAttribute('content', ''));
	await expect(post).toHaveAccessibleName('Post, read (needs attention)');

	await page.reload();
	await expect(post).toHaveAccessibleName('Post, read (needs attention)');
	await expect(page.locator('iframe')).toHaveCount(1);
	await page.evaluate(() => {
		const { dock } = window as any;
		dock.setAttention(dock.state.tabs[1].id, 7);
	});
	await expect(post).toHaveAccessibleName('Post, read (needs attention: 7)');
	await page.evaluate(() => {
		const { dock } = window as any;
		dock.setAttention(dock.state.tabs[1].id, 0);
	});
	// Loaded again, the page says what it asks for now
	await post.click();
	await expect(post).toHaveAccessibleName('Post (needs attention: 3)');
});

test('on a narrow screen the desktops are in a menu of the bar, which says when another needs attention', async ({ page }) => {
	await openDesk(page);
	await asks(page, '/desk/', 2);
	await page.setViewportSize({ width: 390, height: 780 });
	await page.locator('.tabbydock-bar').getByRole('button', { name: 'New desktop' }).click();
	const chosen = page.locator('.tabbydock-bar').getByRole('button').nth(1);
	await expect(chosen).toHaveAccessibleName('Desktop 2 (needs attention: 2)');
	await chosen.click();
	await page.getByRole('menuitem', { name: 'Desktop 1 (needs attention: 2)' }).click();
	await expect(shownTab(page)).toHaveAccessibleName('Home (needs attention: 2)');
	await expect(chosen).toHaveAccessibleName('Desktop 1');
});

test('a desktop is given a colour, which the shell wears while it is in front, and after a reload', async ({ page }) => {
	await openDesk(page);
	await run(page, 'newDesktop');
	await settled(page);
	const accent = (): Promise<string> => page.locator('.tabbydock').evaluate(root => getComputedStyle(root).getPropertyValue('--tabbydock-accent'));
	const usual = await accent();
	const choose = async (name: string): Promise<void> => {
		await at(page, 2).click();
		await page.getByRole('menuitem', { name: 'Colour of this desktop' }).click();
		await page.getByRole('menuitemradio', { name }).click();
	};
	await choose('Red');
	const red = await accent();
	expect(red).not.toBe(usual);
	await expect(at(page, 2).locator('.tabbydock-swatch')).toBeVisible();
	await expect(at(page, 1).locator('.tabbydock-swatch')).toBeHidden();
	expect((await state(page)).desktops.map((each: any) => each.color)).toEqual([null, 'red']);
	await at(page, 1).click();
	expect(await accent()).toBe(usual);
	await page.reload();
	await expect(at(page, 1)).toHaveAttribute('aria-current', 'true');
	await at(page, 2).click();
	expect(await accent()).toBe(red);
	await at(page, 2).click();
	await page.getByRole('menuitem', { name: 'Colour of this desktop' }).click();
	await expect(page.getByRole('menuitemradio', { name: 'Red' })).toHaveAttribute('aria-checked', 'true');
	await page.keyboard.press('Escape');
	await choose('No colour');
	expect(await accent()).toBe(usual);
});
