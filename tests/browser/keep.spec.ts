/** What is remembered, what sleeps, and what the pages say */
import { button, expect, openDesk, openTabs, pageOf, path, settled, shownTab, strips, tab, tabs, test } from './shared.ts';

test('the shell comes back as it was left, and only the pages on screen are loaded', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a', '/desk/long']);
	await openTabs(page, ['/desk/b'], { area: 'right' });
	await pageOf(page, 'Long').locator('#end').scrollIntoViewIfNeeded();
	await page.reload();
	await expect(tabs(page)).toHaveText(['Home', 'A', 'Long', 'B']);
	await settled(page);
	expect(await strips(page, 'right')).toEqual(['B']);
	await expect(page.locator('iframe')).toHaveCount(2);
	await expect.poll(() => pageOf(page, 'Long').locator('body').evaluate(() => window.scrollY)).toBeGreaterThan(1000);
	await tab(page, 'A').click();
	await expect(pageOf(page, 'A').locator('h1')).toHaveText('A');
});

test('a new browser tab finds the last layout, unless the shell is open in another', async ({ page, context }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tabbydock:someone:last'))).toContain('/desk/a');
	const second = await context.newPage();
	await second.goto('/desk/');
	await expect(tabs(second)).toHaveText(['Home']);
	await second.close();
	// What is found is what was written last: this one's, once something changes in it
	await openTabs(page, ['/desk/long']);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tabbydock:someone:last'))).toContain('/desk/long');
	await page.close();
	const third = await context.newPage();
	await third.goto('/desk/');
	await expect(tabs(third)).toHaveText(['Home', 'A', 'Long']);
	// An address asked for is shown, beside what was there
	const fourth = await context.newPage();
	await third.close();
	await fourth.goto('/desk/b');
	await expect(tabs(fourth)).toHaveText(['Home', 'A', 'Long', 'B']);
	await expect(shownTab(fourth)).toHaveText('B');
});

test('a layout that was kept and makes no sense opens an ordinary shell', async ({ page }) => {
	await page.goto('/public');
	await page.evaluate(() => localStorage.setItem('tabbydock:someone:last', '{"version":1,"tabs":[{"id":"x","history":["javascript:alert(1)"],"position":0}],"layout":7}'));
	await openDesk(page);
	await expect(tabs(page)).toHaveText(['Home']);
});

test('an arrangement is saved under a name, opened later with its open pages kept, and deleted', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a'], { split: 'right' });
	await page.keyboard.press('Alt+l');
	const dialog = page.getByRole('dialog', { name: 'Saved layouts' });
	await dialog.getByRole('textbox').fill('Side by side');
	await page.keyboard.press('Enter');
	await expect(dialog.getByRole('button', { name: 'Open the layout Side by side', exact: true })).toBeVisible();
	await page.keyboard.press('Escape');

	await pageOf(page, 'Home').locator('#typed').fill('kept');
	await tab(page, 'A').press('Delete');
	await openTabs(page, ['/desk/b']);
	await page.keyboard.press('Control+k');
	await page.keyboard.type('side by');
	await page.keyboard.press('Enter');
	await expect.poll(() => strips(page, 'main')).toEqual(['Home', 'A']);
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('kept');

	await button(page, 'Saved layouts').click();
	await dialog.getByRole('button', { name: 'Delete the layout Side by side' }).click();
	await expect(dialog.getByText('No layout is saved yet')).toBeVisible();
});

test('a tab long out of sight sleeps and wakes where it was, but never one with something typed, or that cannot say', async ({ page }) => {
	await openDesk(page, '/desk/', { sleepAfter: 0.3 });
	await openTabs(page, ['/desk/long', '/desk/plain', '/desk/a']);
	await tab(page, 'Long').click();
	await pageOf(page, 'Long').locator('body').evaluate(() => window.scrollTo(0, 1500));
	await tab(page, 'Home').click();
	await pageOf(page, 'Home').locator('#typed').fill('mine');
	await tab(page, 'A').click();
	await expect(page.getByRole('tabpanel', { name: 'Long', includeHidden: true })).toHaveCount(0);
	// Twice as long again: the others have had their time
	await page.waitForTimeout(700);
	await expect(page.locator('iframe')).toHaveCount(3);
	await tab(page, 'Long').click();
	await expect.poll(() => pageOf(page, 'Long').locator('body').evaluate(() => window.scrollY)).toBe(1500);
	await tab(page, 'Home').click();
	await expect(pageOf(page, 'Home').locator('#typed')).toHaveValue('mine');
});

test('a tab with unsaved work asks before it closes, and not once the work is sent', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/form']);
	await pageOf(page, 'Form').getByRole('textbox').fill('something');
	const form = page.getByRole('tab', { name: 'Form' });
	await expect(form).toHaveAccessibleName('Form (unsaved work)');
	await page.keyboard.press('Alt+w');
	const question = page.getByRole('dialog', { name: 'Close Form?' });
	await question.getByRole('button', { name: 'Cancel' }).click();
	await expect(form).toBeVisible();
	await expect(pageOf(page, 'Form (unsaved work)').getByRole('textbox')).toHaveValue('something');
	await page.keyboard.press('Alt+w');
	await question.getByRole('button', { name: 'Close and lose it' }).click();
	await expect(tabs(page)).toHaveText(['Home']);
});

test('a page says its icon and its commands, which the palette offers and the page does', async ({ page }) => {
	await openDesk(page, '/desk/a', { icons: { sprite: '/icons.svg' } });
	await expect(page.getByRole('tab').locator('use')).toHaveAttribute('href', '/icons.svg#star');
	await page.keyboard.press('Control+k');
	await page.getByRole('option', { name: 'Greet the page' }).click();
	await expect(shownTab(page)).toHaveText('Greeted');
});

test('a Ctrl click works while a page is still loading', async ({ page }) => {
	await openDesk(page);
	// The page of a tab whose picture never comes is there, and not loaded
	await page.route('**/slow.png', () => {});
	await page.route('**/desk/b', async route => {
		const answer = await route.fetch();
		await route.fulfill({ response: answer, body: (await answer.text()).replace('<h1>', '<img src="/slow.png"><h1>') });
	});
	await page.evaluate(() => void (window as any).dock.open('/desk/b'));
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	const link = page.locator('.tabbydock-panel:not(.is-hidden) iframe').contentFrame().locator('#a');
	await link.click({ modifiers: ['ControlOrMeta'], noWaitAfter: true });
	await expect(tabs(page)).toHaveCount(3);
	expect(page.context().pages()).toHaveLength(1);
});

test('a login page takes the whole browser window, and the tabs are there after it', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/a']);
	await pageOf(page, 'A').locator('body').evaluate(() => window.location.assign('/desk/login'));
	await expect(page).toHaveURL(/\/desk\/login$/);
	await expect(page.locator('.tabbydock')).toHaveCount(0);
	await page.goto('/desk/');
	await expect(tabs(page)).toHaveText(['Home', 'A']);
});

test('only the page now in a tab is heard, and not a frame within it or a page that was there before', async ({ page }) => {
	await openDesk(page);
	await pageOf(page, 'Home').locator('body').evaluate(body => new Promise(done => {
		const inner = Object.assign(document.createElement('iframe'), { src: '/desk/plain', onload: done });
		body.append(inner);
	}));
	const inner = page.frames().find(frame => frame.url().endsWith('/desk/plain'))!;
	const outer = inner.parentFrame()!;
	const own = await outer.evaluate(() => (window as any)[Symbol.for('tabbydock.page')] as string);
	const say = (who: typeof inner, name: string) => who.evaluate(async spoken => {
		window.top!.postMessage({ tabbydock: 'page', page: spoken, type: 'open', address: '/desk/b', area: null, background: true }, location.origin);
	}, name);
	await say(inner, own);
	await say(outer, 'before');
	// Heard after the other two, so that by then they have been refused
	await say(outer, own);
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await settled(page);
	await expect(tabs(page)).toHaveCount(2);
	expect(path(page)).toBe('/desk/');
});

test('no address that runs is opened, whether a page or a search gives it', async ({ page }) => {
	await openDesk(page);
	// What the shell asks the browser to open, whatever the browser then does with it
	await page.evaluate(() => {
		const asked: string[] = (window as any).asked = [];
		window.open = address => (asked.push(String(address)), null);
	});
	await page.evaluate(() => (window as any).dock.update({ search: async () => [{ title: 'A trap', address: 'javascript:void(0)' }] }));
	await pageOf(page, 'Home').locator('body').evaluate(() => (window as any).TabbydockPage.open('javascript:void(0)'));
	await page.keyboard.press('ControlOrMeta+K');
	await page.getByRole('combobox').fill('trap');
	await page.getByRole('option', { name: 'A trap' }).click();
	await pageOf(page, 'Home').locator('body').evaluate(() => (window as any).TabbydockPage.open('https://other.test/'));
	await expect.poll(() => page.evaluate(() => (window as any).asked)).toEqual(['https://other.test/']);
});

test('an address followed to a place in a page shows that place, and a reload shows the page where it was left', async ({ page }) => {
	const scrolled = (): Promise<number> => pageOf(page, 'Long').locator('body').evaluate(() => window.scrollY);
	await openDesk(page, '/desk/long#end');
	await expect.poll(scrolled).toBeGreaterThan(1000);
	await pageOf(page, 'Long').locator('body').evaluate(() => window.scrollTo(0, 200));

	await page.reload();
	await settled(page);
	await expect.poll(scrolled).toBe(200);

	// Gone elsewhere and back by the same address, as from a link: the place it names, not where the tab was left
	await page.goto('about:blank');
	await openDesk(page, '/desk/long#end');
	await expect.poll(scrolled).toBeGreaterThan(1000);
});
