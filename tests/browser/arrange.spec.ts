/** Areas, columns, lines, dragging, the tab's menu and the keys */
import type { Page } from '@playwright/test';
import { button, drag, expect, openDesk, openTabs, pageOf, screen, settled, shownTab, strips, tab, tabs, test } from './shared.ts';

const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

test('a dragged tab goes along its strip, beside a page, into another and to a new area, its page never loaded again', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b']);
	await tab(page, 'Home').click();
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	expect(await strips(page, 'main')).toEqual(['Home A B']);

	const last = (await tab(page, 'B').boundingBox())!;
	await drag(page, tab(page, 'Home'), last.x + last.width - 4, last.y + 5);
	expect(await strips(page, 'main')).toEqual(['A B Home']);

	// The right of the page: a column beside it
	const slot = await boxOf(page, '.tabbydock-area--main .tabbydock-slot');
	await drag(page, tab(page, 'Home'), slot.x + slot.width * 0.85, slot.y + slot.height / 2);
	expect(await strips(page, 'main')).toEqual(['A B', 'Home']);
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
	const [panel, own] = [await page.getByRole('tabpanel', { name: 'Home' }).boundingBox(), await page.locator('.tabbydock-slot').nth(1).boundingBox()];
	expect(panel).toEqual(own);

	// The bottom edge of the shell: the area that was not there
	const dock = await boxOf(page, '.tabbydock-dock');
	await drag(page, tab(page, 'B'), dock.x + dock.width / 2, dock.y + dock.height - 10);
	expect(await strips(page, 'bottom')).toEqual(['B']);

	// The middle of a page: into its column
	const target = (await page.locator('.tabbydock-slot').nth(1).boundingBox())!;
	await drag(page, tab(page, 'B'), target.x + target.width / 2, target.y + target.height / 2);
	expect(await strips(page, 'main')).toEqual(['A', 'Home B']);
	expect(await strips(page, 'bottom')).toEqual([]);
	await tab(page, 'Home').click();
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
});

test('Escape leaves a dragged tab where it was, and a drag does not choose the tab', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	const slot = await boxOf(page, '.tabbydock-slot');
	await drag(page, tab(page, 'Home'), slot.x + slot.width - 100, slot.y + 60, false);
	await expect(page.locator('.tabbydock-landing')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('.tabbydock-landing')).toHaveCount(0);
	await page.mouse.up();
	expect(await strips(page, 'main')).toEqual(['Home A']);
	await expect(shownTab(page)).toHaveText('A');
});

test('the lines resize columns and areas, with the pointer over the pages and with the arrows', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	const width = async () => Math.round((await boxOf(page, '.tabbydock-area--main .tabbydock-pane')).width);
	const before = await width();
	const line = page.getByRole('separator', { name: 'Width of the columns' });
	const at = (await line.boundingBox())!;
	await drag(page, line, at.x + 150, at.y + 200);
	expect(Math.abs(await width() - before - 150)).toBeLessThan(3);
	await line.focus();
	await page.keyboard.press('ArrowLeft');
	expect(Math.abs(await width() - before - 126)).toBeLessThan(3);
	await expect(line).toHaveAttribute('aria-valuenow', /^\d+$/);
	await line.dblclick();
	expect(Math.abs(await width() - before)).toBeLessThan(3);

	const height = async () => Math.round((await boxOf(page, '.tabbydock-area--bottom')).height);
	const low = await height();
	await page.getByRole('separator', { name: 'Height of the bottom area' }).focus();
	await page.keyboard.press('ArrowUp');
	expect(await height()).toBe(low + 24);
	// The frames follow
	expect(await page.getByRole('tabpanel', { name: 'B', exact: true }).boundingBox()).toEqual(await page.locator('.tabbydock-area--bottom .tabbydock-slot').boundingBox());
});

test('the tab\'s menu has the moves, and is worked from the keyboard', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await tab(page, 'Home').click({ button: 'right' });
	const menu = page.getByRole('menu', { name: 'Home' });
	await menu.getByRole('menuitem', { name: 'New column on the right' }).click();
	expect(await strips(page, 'main')).toEqual(['A', 'Home']);
	await expect(page.locator('[aria-live]')).toHaveText('Home moved to a column of its own');

	await tab(page, 'A').focus();
	await page.keyboard.press('Alt+m');
	await expect(page.getByRole('menuitem', { name: 'Reload' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(tab(page, 'A')).toBeFocused();
	expect(await strips(page, 'main')).toEqual(['A', 'Home']);
	await page.keyboard.press('Alt+m');
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('menu')).toHaveCount(0);
	await expect(tabs(page)).toHaveText(['A']);
});

test('the keys move, split, fold, close and reopen, from inside a page too', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b']);
	await screen(page).locator('h1').click();
	await page.keyboard.press('Alt+Shift+Comma');
	await expect.poll(() => strips(page, 'main')).toEqual(['Home B A']);
	await page.keyboard.press('Alt+s');
	await expect.poll(() => strips(page, 'main')).toEqual(['Home A', 'B']);
	await page.keyboard.press('Alt+Shift+ArrowRight');
	await expect.poll(() => strips(page, 'right')).toEqual(['B']);
	await page.keyboard.press('Alt+Shift+ArrowDown');
	await expect.poll(() => strips(page, 'bottom')).toEqual(['B']);
	await page.keyboard.press('Alt+j');
	await expect(page.locator('.tabbydock-area--bottom .tabbydock-pane')).toHaveClass(/is-folded/);
	// Folded, its page is out of sight and the main area has the keys
	await expect(page.getByRole('tabpanel', { name: 'B', exact: true })).toBeHidden();
	await page.keyboard.press('Alt+Period');
	await expect(page.locator('.is-focused [aria-selected=true]')).toHaveText('Home');
	await page.keyboard.press('Alt+w');
	await expect(tabs(page)).toHaveText(['A', 'B']);
	await page.keyboard.press('Alt+Shift+T');
	await expect(tabs(page)).toHaveText(['A', 'Home', 'B']);
});

test('F6 goes round the menu and the columns on screen, the focus in what is shown', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await openTabs(page, ['/desk/b'], { area: 'right' });
	const focused = page.locator('.is-focused [aria-selected=true]');
	await expect(focused).toHaveText('B');
	await page.keyboard.press('F6');
	await expect(page.locator('nav :focus')).toHaveCount(1);
	for (const name of ['Home', 'A', 'B']) {
		await page.keyboard.press('F6');
		await expect(focused).toHaveText(name);
		await expect(page.getByRole('tabpanel', { name, exact: true }).locator('iframe')).toBeFocused();
	}
	await page.keyboard.press('Shift+F6');
	await expect(focused).toHaveText('A');
});

test('a tab moved by a key keeps the focus where it was, in the strip', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await tab(page, 'A').focus();
	await page.keyboard.press('Alt+Shift+ArrowDown');
	await expect(tab(page, 'A')).toBeFocused();
	expect(await strips(page, 'bottom')).toEqual(['A']);
});

test('links say where they open, and one in a view leaves the view where it is', async ({ page }) => {
	await openDesk(page);
	await pageOf(page, 'Home').locator('#right').click();
	await expect.poll(() => strips(page, 'right')).toEqual(['B']);
	await pageOf(page, 'Home').locator('#split').click();
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'B']);
	await page.getByRole('link', { name: 'The view' }).click();
	await expect.poll(() => strips(page, 'bottom')).toEqual(['View']);
	await settled(page);
	await pageOf(page, 'View').locator('#own').click();
	await settled(page);
	await expect(tabs(page)).toHaveCount(4);
	await pageOf(page, 'View').locator('#a').click();
	await expect.poll(async () => (await strips(page, 'main')).join('|')).toContain('A');
	expect(await strips(page, 'bottom')).toEqual(['View']);
	// A view is open only once
	await page.getByRole('link', { name: 'The view' }).click();
	expect(await strips(page, 'bottom')).toEqual(['View']);
});

test('every shortcut is in the list a key brings up', async ({ page }) => {
	await openDesk(page);
	await page.keyboard.press('Control+/');
	const list = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
	for (const name of ['Close tab', 'New column on the right', 'Ring the bell', 'Go along a strip of tabs'])
		await expect(list.getByText(name, { exact: true })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(list).toHaveCount(0);
	await page.keyboard.press('Alt+n');
	await expect(page.locator('body')).toHaveAttribute('data-rung', 'yes');
});

test('the menu folds to its icons and marks the page in front', async ({ page }) => {
	await openDesk(page);
	await expect(page.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
	await page.getByRole('link', { name: 'Letter A' }).click();
	await expect(tabs(page)).toHaveText(['Home', 'A']);
	await expect(page.getByRole('link', { name: 'Letter A' })).toHaveAttribute('aria-current', 'page');
	// A tooltip only where the name is not in sight
	const letter = page.locator('.tabbydock-rail-item', { hasText: 'Letter A' });
	await expect(letter).not.toHaveAttribute('title');
	await button(page, 'Fold or open the menu').click();
	await expect.poll(async () => (await boxOf(page, '.tabbydock-rail')).width).toBeLessThan(60);
	await expect(letter).toHaveAttribute('title', 'Letter A');
	await expect(letter).toHaveAccessibleName('Letter A 3');
	await expect(page.getByText('All well')).toBeVisible();
});

test('the tab shown is whole in its strip, however many there are and whatever its page calls itself', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b', '/desk/long', '/desk/form', '/desk/plain', '/desk/a', '/desk/b', '/desk/long', '/desk/form', '/desk/a']);
	const isWhole = () => page.locator('.tabbydock-tab.is-shown').evaluate(shown => {
		const [own, strip] = [shown.getBoundingClientRect(), shown.parentElement!.getBoundingClientRect()];
		return own.left >= strip.left - 1 && own.right <= strip.right + 1;
	});
	await expect.poll(isWhole).toBe(true);
	await screen(page).locator('body').evaluate(() => document.title = 'A much longer name');
	await expect(shownTab(page)).toHaveText('A much longer name');
	await expect.poll(isWhole).toBe(true);
	await page.setViewportSize({ width: 900, height: 700 });
	await expect.poll(isWhole).toBe(true);
});

test('a tab taken to an edge of the shell has the whole of it, outside the areas that were there', async ({ page, browserName }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/form', '/desk/long']);
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	const loads = await pageOf(page, 'A').locator('body').evaluate(() => performance.timeOrigin);
	const whole = await boxOf(page, '.tabbydock-dock');
	const area = (side: string) => boxOf(page, '.tabbydock-area--' + side);
	const [middleX, middleY] = [whole.x + whole.width / 2, whole.y + whole.height / 2];

	// While it is dragged, a line along the edge says where it goes, as wide as those that resize
	await drag(page, tab(page, 'A'), whole.x + whole.width - 3, middleY, false);
	const share = () => boxOf(page, '.tabbydock-landing');
	await expect.poll(async () => (await share()).height).toBe(whole.height);
	await expect.poll(async () => Math.round((await share()).x + (await share()).width)).toBe(Math.round(whole.x + whole.width));
	await expect.poll(async () => Math.round((await share()).width)).toBe(3);
	await page.mouse.up();
	await expect.poll(() => strips(page, 'right')).toEqual(['A']);
	const right = await area('right');
	expect([right.y, right.height]).toEqual([whole.y, whole.height]);
	expect(Math.round(right.width)).toBe(420);
	expect((await area('bottom')).width).toBeLessThan(whole.width - right.width + 1);

	// Past the end of the browser's window is its end. Playwright's Firefox does not tell a page of a release out there
	await drag(page, tab(page, 'Form'), middleX, browserName === 'firefox' ? whole.y + 1 : -40);
	await expect.poll(() => strips(page, 'top')).toEqual(['Form']);
	expect((await area('top')).width).toBe(whole.width);
	expect((await area('right')).y).toBeGreaterThan(whole.y);

	await drag(page, tab(page, 'Long'), whole.x + 3, middleY);
	await expect.poll(() => strips(page, 'left')).toEqual(['Long']);
	expect((await area('left')).height).toBe(whole.height);

	// The bottom area, there already, is taken out to the edge by its own tab
	await drag(page, tab(page, 'B'), middleX, whole.y + whole.height - 3);
	await expect.poll(async () => (await area('bottom')).width).toBe(whole.width);
	expect(await strips(page, 'main')).toEqual(['Home']);
	expect(await pageOf(page, 'A').locator('body').evaluate(() => performance.timeOrigin)).toBe(loads);

	// Each has its line, and it all comes back
	await page.getByRole('separator', { name: 'Width of the left area' }).focus();
	const before = (await area('left')).width;
	await page.keyboard.press('ArrowLeft');
	await expect.poll(async () => (await area('left')).width).toBe(before - 24);
	const places = await Promise.all(['left', 'top', 'right', 'bottom'].map(area));
	await page.reload();
	await expect(tabs(page)).toHaveCount(5);
	expect(await Promise.all(['left', 'top', 'right', 'bottom'].map(area))).toEqual(places);
});

test('an edge that is taken gives another row, or another column, every time, and each keeps its size', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/form', '/desk/long']);
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	const whole = await boxOf(page, '.tabbydock-dock');
	const boxes = (side: string) => page.locator('.tabbydock-area--' + side).evaluateAll(areas => areas.map(area => {
		const { left, top, width, height } = area.getBoundingClientRect();
		return { left, top, width, height };
	}));
	const [middleX, middleY] = [whole.x + whole.width / 2, whole.y + whole.height / 2];
	const [first] = await boxes('bottom');

	// The bar under the areas is on the way to the end of the shell, and counts as it
	const bar = await boxOf(page, '.tabbydock-bar');
	await drag(page, tab(page, 'A'), middleX, bar.y + bar.height - 1);
	await expect.poll(() => strips(page, 'bottom')).toEqual(['B', 'A']);
	const [inner, outer] = await boxes('bottom');
	expect([inner!.width, outer!.width, inner!.height, outer!.top + outer!.height]).toEqual([whole.width, whole.width, first!.height, whole.y + whole.height]);
	expect(outer!.top).toBeGreaterThanOrEqual(inner!.top + inner!.height);

	for (const name of ['Form', 'Long'])
		await drag(page, tab(page, name), whole.x + whole.width - 3, middleY);
	await expect.poll(() => strips(page, 'right')).toEqual(['Form', 'Long']);
	expect((await boxes('right')).map(box => box.height)).toEqual([whole.height, whole.height]);

	// Each has its own line, which leaves the other as it is
	const line = page.getByRole('separator', { name: 'Height of the bottom area' }).last();
	await line.focus();
	await page.keyboard.press('ArrowDown');
	await expect.poll(async () => (await boxes('bottom')).map(box => box.height)).toEqual([inner!.height, outer!.height - 24]);

	const places = [await boxes('bottom'), await boxes('right')];
	await page.reload();
	await expect(tabs(page)).toHaveCount(5);
	expect([await boxes('bottom'), await boxes('right')]).toEqual(places);

	// Folded, both are their strips; a narrow screen has them as one
	for (const area of await page.locator('.tabbydock-area--bottom').all())
		await area.getByRole('button', { name: 'Fold this part' }).click();
	await expect(page.locator('.tabbydock-area--bottom .is-folded')).toHaveCount(2);
	await tab(page, 'A').click();
	await page.setViewportSize({ width: 420, height: 700 });
	await expect(page.locator('.tabbydock-pane')).toHaveCount(1);
	await expect(tabs(page)).toHaveCount(5);
	await expect(shownTab(page)).toHaveText('A');
});

test('a tab let go in a gap opens there, where the line of the gap shows', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/form', '/desk/long']);
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	await tab(page, 'A').click();
	await page.keyboard.press('Alt+s');
	await expect.poll(() => strips(page, 'main')).toEqual(['Home Form Long', 'A']);

	/** The middle of what is shown while [name] is dragged onto a line, and that of the line */
	const over = async (name: string, line: string): Promise<number[][]> => {
		const gap = await boxOf(page, line);
		await drag(page, tab(page, name), gap.x + gap.width / 2, gap.y + gap.height / 2, false);
		const shown = await boxOf(page, '.tabbydock-landing');
		return [shown, gap].map(box => [box.x + box.width / 2, box.y + box.height / 2, Math.max(box.width, box.height)].map(Math.round));
	};
	const [column, columnLine] = await over('Form', '.tabbydock-area--main .tabbydock-line--column');
	expect(column).toEqual(columnLine);
	await page.mouse.up();
	await expect.poll(() => strips(page, 'main')).toEqual(['Home Long', 'Form', 'A']);

	// Among the strips it is still that gap, and at its other end it is the edge of the shell
	const gap = await boxOf(page, '.tabbydock-area--main .tabbydock-line--column');
	await drag(page, tab(page, 'Form'), gap.x, gap.y + 12, false);
	await expect(page.locator('.tabbydock-landing')).toBeHidden();
	await page.keyboard.press('Escape');
	await page.mouse.up();
	const whole = await boxOf(page, '.tabbydock-dock');
	const side = await boxOf(page, '.tabbydock-line--row');
	await drag(page, tab(page, 'Long'), whole.x + whole.width - 10, side.y, false);
	expect((await boxOf(page, '.tabbydock-landing')).height).toBe(whole.height);
	await page.keyboard.press('Escape');
	await page.mouse.up();

	const [row, rowLine] = await over('Long', '.tabbydock-line--row');
	expect(row).toEqual(rowLine);
	await page.mouse.up();
	await expect.poll(() => strips(page, 'bottom')).toEqual(['Long', 'B']);
	expect((await boxOf(page, '.tabbydock-area--bottom')).width).toBe((await boxOf(page, '.tabbydock-dock')).width);

	// Beside its own gap there is nowhere to go
	const own = await boxOf(page, '.tabbydock-line--row');
	await drag(page, tab(page, 'Long'), own.x + own.width / 2, own.y, false);
	await expect(page.locator('.tabbydock-landing')).toBeHidden();
	await page.mouse.up();
	expect(await strips(page, 'bottom')).toEqual(['Long', 'B']);
});

test('a page is divided in rows, which are resized, moved between, kept and folded', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/form']);
	const slot = await boxOf(page, '.tabbydock-slot');
	const heights = () => page.locator('.tabbydock-area--main .tabbydock-pane').evaluateAll(panes => panes.map(pane => Math.round(pane.getBoundingClientRect().height)));
	await drag(page, tab(page, 'A'), slot.x + slot.width / 2, slot.y + slot.height * 0.2, false);
	await expect.poll(async () => Math.round((await boxOf(page, '.tabbydock-landing')).height)).toBe(Math.round(slot.height / 2));
	await page.mouse.up();
	await expect.poll(() => strips(page, 'main')).toEqual(['A', 'Home Form']);
	const [above, below] = await heights();
	expect(Math.abs(above! - below!)).toBeLessThanOrEqual(1);

	const line = page.getByRole('separator', { name: 'Height of the rows' });
	await line.focus();
	await page.keyboard.press('ArrowDown');
	// Rounded, a height may be a pixel off
	await expect.poll(async () => Math.abs((await heights())[0]! - above! - 24)).toBeLessThanOrEqual(1);

	// Into the gap between the two, and to the next row by the keys
	const gap = (await line.boundingBox())!;
	await drag(page, tab(page, 'Form'), gap.x + gap.width / 2, gap.y);
	await expect.poll(() => strips(page, 'main')).toEqual(['A', 'Form', 'Home']);
	const kept = await heights();
	await page.reload();
	await expect(tabs(page)).toHaveCount(3);
	expect(await heights()).toEqual(kept);
	await tab(page, 'Form').focus();
	await page.keyboard.press('Alt+Shift+ArrowDown');
	await expect.poll(() => strips(page, 'main')).toEqual(['A', 'Home Form']);

	// A row is divided in two columns, and that is what is shown: the other stays as wide as it was
	const [first, second] = [page.locator('.tabbydock-area--main .tabbydock-slot').first(), page.locator('.tabbydock-area--main .tabbydock-slot').nth(1)];
	const [upper, lower] = [(await first.boundingBox())!, (await second.boundingBox())!];
	await drag(page, tab(page, 'Form'), upper.x + upper.width * 0.9, upper.y + upper.height / 2, false);
	const placeOf = async (selector: string) => Object.values(await boxOf(page, selector)).map(Math.round);
	// It glides there
	await expect.poll(() => placeOf('.tabbydock-landing')).toEqual([upper.x + upper.width / 2, upper.y, upper.width / 2, upper.height].map(Math.round));
	await page.mouse.up();
	await expect.poll(() => strips(page, 'main')).toEqual(['A', 'Form', 'Home']);
	const [left, right] = await Promise.all(['A', 'Form'].map(name => page.getByRole('tabpanel', { name, exact: true }).boundingBox()));
	expect([left!.y, left!.height]).toEqual([right!.y, right!.height]);
	expect((await page.getByRole('tabpanel', { name: 'Home', exact: true }).boundingBox())!.width).toBe(lower.width);
	// With its tab gone, the row is whole again
	await drag(page, tab(page, 'Form'), lower.x + lower.width / 2, lower.y + lower.height / 2);
	await expect.poll(() => strips(page, 'main')).toEqual(['A', 'Home Form']);
	expect((await page.getByRole('tabpanel', { name: 'A', exact: true }).boundingBox())!.width).toBe(upper.width);

	// Below, folded, each row is its strip
	await openTabs(page, ['/desk/b', '/desk/long'], { area: 'bottom' });
	const bottom = await boxOf(page, '.tabbydock-area--bottom .tabbydock-slot');
	await drag(page, tab(page, 'B'), bottom.x + bottom.width / 2, bottom.y + 10);
	await expect.poll(() => strips(page, 'bottom')).toEqual(['B', 'Long']);
	for (let left = 2; left; left--)
		await page.locator('.tabbydock-area--bottom').getByRole('button', { name: 'Fold this part' }).first().click();
	const strip = await boxOf(page, '.tabbydock-area--bottom .tabbydock-strip');
	await expect.poll(async () => Math.round((await boxOf(page, '.tabbydock-area--bottom')).height)).toBe(Math.round(strip.height * 2) + 1);
	await expect(tab(page, 'B')).toBeVisible();
});

test('a tab dropped on the strip of the empty main area opens in it', async ({ page }) => {
	await openDesk(page);
	const whole = await boxOf(page, '.tabbydock-dock');
	await drag(page, tab(page, 'Home'), whole.x + whole.width - 3, whole.y + whole.height / 2);
	await expect.poll(() => strips(page, 'right')).toEqual(['Home']);
	const strip = await boxOf(page, '.tabbydock-area--main .tabbydock-strip');
	await drag(page, tab(page, 'Home'), strip.x + strip.width / 2, strip.y + strip.height / 2);
	await expect.poll(() => strips(page, 'main')).toEqual(['Home']);
	expect(await strips(page, 'right')).toEqual([]);
});

test('the main area left with no tab is closed with its button, and the others have its place', async ({ page }) => {
	await openDesk(page);
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	const close = button(page, 'Close this area');
	const whole = await boxOf(page, '.tabbydock-dock');
	await drag(page, tab(page, 'Home'), whole.x + whole.width - 3, whole.y + whole.height / 2);
	await expect.poll(() => strips(page, 'right')).toEqual(['Home']);
	await close.click();
	await expect(close).toHaveCount(0);
	expect(await strips(page, 'main')).toEqual(['Home']);
	await expect.poll(async () => (await boxOf(page, '.tabbydock-area--main')).width).toBe(whole.width);
	await expect(tab(page, 'Home')).toBeFocused();
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
	// With no other area there is nothing to close it for
	await page.keyboard.press('Delete');
	await expect(tabs(page)).toHaveCount(0);
	await expect(close).toHaveCount(0);
});

test('the keys take a tab out to the edge a step at a time, and the focus stays in the strip', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	await openTabs(page, ['/desk/a']);
	const whole = await boxOf(page, '.tabbydock-dock');
	await tab(page, 'A').focus();
	await page.keyboard.press('Alt+Shift+ArrowRight');
	await expect.poll(() => strips(page, 'right')).toEqual(['A']);
	expect((await boxOf(page, '.tabbydock-area--right')).height).toBeLessThan(whole.height);
	await page.keyboard.press('Alt+Shift+ArrowRight');
	await expect.poll(async () => (await boxOf(page, '.tabbydock-area--right')).height).toBe(whole.height);
	await expect(tab(page, 'A')).toBeFocused();
	await page.keyboard.press('Alt+Shift+ArrowUp');
	await expect.poll(() => strips(page, 'top')).toEqual(['A']);
	await page.keyboard.press('Alt+Shift+ArrowDown');
	await expect.poll(() => strips(page, 'main')).toEqual(['Home A']);
});

test('a folded area keeps the space between it and the rest', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/b'], { area: 'bottom' });
	await page.locator('.tabbydock').evaluate(root => (root as HTMLElement).style.setProperty('--tabbydock-gap', '9px'));
	const space = async () => {
		const [main, bottom] = [await boxOf(page, '.tabbydock-area--main'), await boxOf(page, '.tabbydock-area--bottom')];
		return Math.round(bottom.y - main.y - main.height);
	};
	await expect.poll(space).toBe(9);
	await page.locator('.tabbydock-area--bottom').getByRole('button', { name: 'Fold this part' }).click();
	await expect(page.locator('.tabbydock-area--bottom .is-folded')).toBeVisible();
	expect(await space()).toBe(9);
});

test('a column folds to its icons and gives its room, and opens on the one chosen, its page as it was', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await openTabs(page, ['/desk/long']);
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	const folded = page.locator('.tabbydock-pane').first();
	const whole = await boxOf(page, '.tabbydock-area--main');
	const other = page.getByRole('tabpanel', { name: 'Long', exact: true });
	const before = (await other.boundingBox())!.width;
	const fold = folded.getByRole('button', { name: 'Fold this part' });
	await fold.click();
	await expect(folded.getByRole('button', { name: 'Open this part' })).toBeFocused();
	const strip = (await folded.boundingBox())!;
	expect([strip.width < 60, Math.round(strip.height)]).toEqual([true, Math.round(whole.height)]);
	await expect.poll(async () => Math.round((await other.boundingBox())!.width)).toBeGreaterThan(before * 1.8);
	// The last one open has no arrow
	await expect(page.getByRole('button', { name: 'Fold this part' })).toHaveCount(0);
	await expect(page.getByRole('separator')).toHaveCount(0);
	await expect(tab(page, 'Home')).toBeVisible();
	await page.reload();
	await expect(folded).toHaveClass(/is-upright/);
	// The letter stands for a tab with no icon; the tab still has its name
	await tab(page, 'Home').click();
	await expect(folded).not.toHaveClass(/is-folded/);
	await expect(page.getByRole('separator')).toHaveCount(1);
	await page.keyboard.press('Alt+j');
	await expect(folded).toHaveClass(/is-folded/);
	await page.keyboard.press('Alt+Shift+J');
	await expect(folded).not.toHaveClass(/is-folded/);
});

test('a folded page is not loaded again, and a tab let go on the icons goes among them', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/b']);
	await openTabs(page, ['/desk/long'], { split: 'right' });
	await tab(page, 'Home').click();
	await pageOf(page, 'Home').locator('#typed').fill('kept');
	await page.getByRole('button', { name: 'Fold this part' }).first().click();
	const second = (await tab(page, 'A').boundingBox())!;
	await drag(page, tab(page, 'Long'), second.x + second.width / 2, second.y + second.height * 0.8);
	await expect.poll(() => strips(page, 'main')).toEqual(['Home A Long B']);
	await tab(page, 'Home').click();
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');
});

test('the main area folds too, and the area beside it has its room', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { area: 'bottom' });
	await openTabs(page, ['/desk/b'], { area: 'right' });
	const [main, right, bottom] = ['main', 'right', 'bottom'].map(area => page.locator('.tabbydock-area--' + area));
	const dock = await boxOf(page, '.tabbydock-dock');
	const [low, wide] = [(await bottom!.boundingBox())!.height, (await right!.boundingBox())!.width];
	await main!.getByRole('button', { name: 'Fold this part' }).click();
	const narrow = (await main!.boundingBox())!.width;
	expect(narrow).toBeLessThan(60);
	await expect.poll(async () => Math.round((await right!.boundingBox())!.width + narrow)).toBe(Math.round(dock.width) - 1);
	expect((await bottom!.boundingBox())!.height).toBe(low);
	// Both folded, they are two strips over the one below, which has all the room
	await right!.getByRole('button', { name: 'Fold this part' }).click();
	await expect.poll(async () => (await main!.boundingBox())!.height).toBeLessThan(60);
	expect((await right!.boundingBox())!.width).toBe(wide);
	await expect.poll(async () => (await bottom!.boundingBox())!.height).toBeGreaterThan(dock.height - 60);
	await main!.getByRole('button', { name: 'Open this part' }).click();
	expect((await bottom!.boundingBox())!.height).toBe(low);
	await expect(right!.locator('.is-upright')).toBeVisible();
});

test('the words of the shell are not selected, and what is typed in it is', async ({ page }) => {
	await openDesk(page);
	await page.locator('.tabbydock-bar').click({ position: { x: 400, y: 8 } });
	await page.keyboard.press('ControlOrMeta+a');
	expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
	await page.keyboard.press('ControlOrMeta+k');
	const field = page.getByRole('combobox');
	await field.fill('typed');
	await field.selectText();
	expect(await field.evaluate((input: HTMLInputElement) => input.selectionEnd! - input.selectionStart!)).toBe(5);
});

test('a key of the shell is heard while the page in front is still on its way, and the page has the keys once it is there', async ({ page }) => {
	await openDesk(page);
	const gates: (() => void)[] = [];
	await page.route('**/desk/plain*', async route => {
		await new Promise<void>(resolve => gates.push(resolve));
		await route.continue();
	});
	const arrive = async (): Promise<void> => {
		await expect.poll(() => gates.length).toBe(1);
		gates.pop()!();
		await settled(page);
	};
	const hasKeys = (address: string): Promise<boolean> => page.evaluate(at => document.activeElement?.matches(`.tabbydock-panel:not(.is-hidden) iframe[src$="${at}"]`) ?? false, address);

	// The palette's key is heard, and the page that arrives does not take the keys from the palette
	await page.evaluate(() => void (window as any).dock.open('/desk/plain'));
	await expect(page.locator('.is-loading')).toHaveCount(1);
	await page.keyboard.press('ControlOrMeta+k');
	const field = page.getByRole('combobox');
	await expect(field).toBeFocused();
	await arrive();
	await expect(field).toBeFocused();
	await page.keyboard.press('Escape');

	// Left alone, they go to the page when it is there
	await page.evaluate(() => void (window as any).dock.open('/desk/plain?again'));
	await expect(page.locator('.is-loading')).toHaveCount(1);
	expect(await hasKeys('/desk/plain?again')).toBe(false);
	await arrive();
	await expect.poll(() => hasKeys('/desk/plain?again')).toBe(true);
});
