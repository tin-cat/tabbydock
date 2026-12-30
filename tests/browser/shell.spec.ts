import { button, expect, path, screen, shownTab, tab, tabs, test } from './shared.ts';
import type { Page } from '@playwright/test';

/** The shell at [address], its page loaded */
async function open(page: Page, address = '/app/', title = 'Home'): Promise<void> {
	await page.goto(address);
	await expect(tabs(page)).toHaveText([title]);
	await expect(page.locator('.is-loading')).toHaveCount(0);
}

/** Goes through a link in the page in front, and waits for the page it leads to */
async function follow(page: Page, link: string, title: string): Promise<void> {
	await screen(page).locator(link).click();
	await expect(shownTab(page)).toHaveText(title);
	await expect(page.locator('.is-loading')).toHaveCount(0);
}

test('opens the page of its address in a tab, its frame exactly over its place', async ({ page }) => {
	await open(page, '/app/a', 'A');
	await expect(page).toHaveTitle('A - Test');
	expect(await page.locator('.tabbydock-panel').boundingBox()).toEqual(await page.locator('.tabbydock-slot').boundingBox());
	await page.setViewportSize({ width: 700, height: 500 });
	await expect.poll(async () => (await page.locator('.tabbydock-panel').boundingBox())?.width).toBe(700);
});

test('a Ctrl click and the middle button open tabs behind, and choosing one shows it with nothing loaded again', async ({ page }) => {
	await open(page);
	await screen(page).locator('#a').click({ modifiers: ['ControlOrMeta'] });
	await expect(tabs(page)).toHaveText(['Home', 'A']);
	await expect(shownTab(page)).toHaveText('Home');
	await screen(page).locator('#b').click({ button: 'middle' });
	await expect(tabs(page)).toHaveText(['Home', 'A', 'B']);
	expect(page.context().pages()).toHaveLength(1);

	await tabs(page).nth(1).click();
	await expect.poll(() => path(page)).toBe('/app/a');
	await screen(page).locator('#typed').fill('kept');
	await tabs(page).nth(0).click();
	await expect(screen(page).locator('h1')).toHaveText('Home');
	await tabs(page).nth(1).click();
	await expect(screen(page).locator('#typed')).toHaveValue('kept');
});

test('a link to a new window opens a tab in front, one out of the application a tab of the browser', async ({ page, context }) => {
	await open(page);
	await screen(page).locator('#blank').click();
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await expect(shownTab(page)).toHaveText('B');

	await tabs(page).nth(0).click();
	const [outside] = await Promise.all([context.waitForEvent('page'), screen(page).locator('#outside').click()]);
	await expect(outside).toHaveTitle('Public');
	await expect(tabs(page)).toHaveText(['Home', 'B']);
});

test('a link in a drawing is a link', async ({ page }) => {
	await open(page);
	await screen(page).locator('#drawn').click({ modifiers: ['ControlOrMeta'] });
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	expect(path(page)).toBe('/app/');
});

test('a click the page takes for itself is left to it', async ({ page }) => {
	await open(page);
	await screen(page).locator('#taken').click({ modifiers: ['ControlOrMeta'] });
	await expect.poll(() => screen(page).locator('body').evaluate(() => document.title)).toBe('Taken');
	await expect(tabs(page)).toHaveCount(1);
});

test('each tab has its own back and forward, which move no other', async ({ page }) => {
	await open(page);
	await screen(page).locator('#blank').click();
	await expect(shownTab(page)).toHaveText('B');
	await expect(page.locator('.is-loading')).toHaveCount(0);
	await tabs(page).nth(0).click();
	await follow(page, '#a', 'A');
	await tabs(page).nth(1).click();
	await follow(page, '#a', 'A');
	await follow(page, '#b', 'B');

	// The last moves of the shell were the second tab's: the first one's back is its own all the same
	await tabs(page).nth(0).click();
	await button(page, 'Back').click();
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await expect.poll(() => path(page)).toBe('/app/');
	await expect(button(page, 'Back')).toBeDisabled();
	await button(page, 'Forward').click();
	await expect(tabs(page)).toHaveText(['A', 'B']);
	await expect(button(page, 'Forward')).toBeDisabled();
});

test('back and forward know a redirect and a move within a page', async ({ page }) => {
	await open(page, '/app/a', 'A');
	await screen(page).locator('#part').first().click();
	await expect.poll(() => path(page)).toBe('/app/a#part');
	await button(page, 'Back').click();
	await expect.poll(() => path(page)).toBe('/app/a');
	await follow(page, '#moved', 'B');
	expect(path(page)).toBe('/app/b');
	await button(page, 'Back').click();
	await expect(shownTab(page)).toHaveText('A');
	await expect(button(page, 'Back')).toBeDisabled();
});

test('a form is never sent again: back from its answer is the form, and a saved one is a page like any other', async ({ page }) => {
	const sent: string[] = [];
	page.on('request', request => {
		if (request.method() === 'POST')
			sent.push(request.url());
	});
	await open(page);
	await follow(page, '#form', 'Form');
	await screen(page).getByRole('button').click();
	await expect(shownTab(page)).toHaveText('Refused');
	await button(page, 'Back').click();
	await expect(shownTab(page)).toHaveText('Form');
	await expect(page.locator('.is-loading')).toHaveCount(0);

	await screen(page).locator('input').fill('something');
	await screen(page).getByRole('button').click();
	await expect(shownTab(page)).toHaveText('Saved');
	await expect.poll(() => path(page)).toBe('/app/saved');
	await button(page, 'Back').click();
	await expect(shownTab(page)).toHaveText('Form');
	await button(page, 'Back').click();
	await expect(shownTab(page)).toHaveText('Home');
	expect(sent).toHaveLength(2);
});

test('the browser\'s own back brings forward the tab it moves', async ({ page }) => {
	await open(page);
	await follow(page, '#a', 'A');
	await button(page, 'New tab').click();
	await expect(tabs(page)).toHaveText(['A', 'Home']);
	await expect(page.locator('.is-loading')).toHaveCount(0);
	await expect(shownTab(page)).toHaveText('Home');
	await page.evaluate(() => window.history.back());
	await expect(tabs(page)).toHaveText(['Home', 'Home']);
	await expect(tabs(page).nth(0)).toHaveAttribute('aria-selected', 'true');
});

test('a page that takes the focus as it loads behind does not take it from the one in front', async ({ page }) => {
	await open(page, '/app/a', 'A');
	await screen(page).locator('#typed').click();
	await page.evaluate(() => {
		const link = Object.assign(document.createElement('a'), { href: '/app/focus', textContent: 'Focus' });
		document.body.append(link);
		link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ctrlKey: true, metaKey: true }));
	});
	await expect(tabs(page)).toHaveText(['A', 'Focus']);
	await page.keyboard.type('mine');
	await expect(screen(page).locator('#typed')).toHaveValue('mine');

	// Nor later, from a script of its own
	const behind = page.frames().find(frame => frame.url().endsWith('/app/focus'))!;
	// In a task of the page's own, as its scripts run: what evaluate() runs is not one, and what must follow a script
	// may then wait until after the next key
	const takeFocus = () => behind.evaluate(() => new Promise<void>(done => setTimeout(() => {
		(document.activeElement as HTMLElement).blur();
		document.getElementById('taker')!.focus();
		done();
	})));
	await takeFocus();
	await page.keyboard.type(' still');
	await expect(screen(page).locator('#typed')).toHaveValue('mine still');
	await expect(shownTab(page)).toHaveText('A');

	// Nor from the shell's own strip
	await shownTab(page).focus();
	await takeFocus();
	await expect(shownTab(page)).toBeFocused();
	await expect(shownTab(page)).toHaveText('A');
});

test('the strip is worked from the keyboard, and the last tab may be closed', async ({ page }) => {
	await open(page);
	await screen(page).locator('#a').click({ modifiers: ['ControlOrMeta'] });
	await screen(page).locator('#b').click({ modifiers: ['ControlOrMeta'] });
	await expect(tabs(page)).toHaveText(['Home', 'A', 'B']);

	await shownTab(page).focus();
	await page.keyboard.press('ArrowRight');
	await expect(tabs(page).nth(1)).toBeFocused();
	await expect(shownTab(page)).toHaveText('Home');
	await page.keyboard.press('Enter');
	await expect(shownTab(page)).toHaveText('A');
	await expect(page.locator('.tabbydock-panel:not(.is-hidden) iframe')).toBeFocused();

	await shownTab(page).focus();
	await page.keyboard.press('Delete');
	await expect(tabs(page)).toHaveText(['Home', 'B']);
	await expect(tabs(page).nth(1)).toBeFocused();
	await page.keyboard.press('Delete');
	await page.keyboard.press('Delete');
	await expect(tabs(page)).toHaveCount(0);
	await expect(tabs(page)).toHaveCount(0);
	await expect(page.locator('iframe')).toHaveCount(0);
	await button(page, 'New tab').click();
	await expect(tabs(page)).toHaveText(['Home']);
});

test('on a site of files the tab in front is after the # of the shell, which a reload, a link and a new window follow', async ({ page, context }) => {
	await page.goto('/still/#/still/pages/b');
	await expect(shownTab(page)).toHaveText('B');
	expect(path(page)).toBe('/still/#/still/pages/b');
	await page.reload();
	await expect(tabs(page)).toHaveText(['B']);

	// Another page is asked for where the shell already is
	await page.evaluate(() => window.location.hash = '/still/pages/a');
	await expect(shownTab(page)).toHaveText('A');
	await screen(page).locator('#b').click();
	await expect(shownTab(page)).toHaveText('B');
	await expect.poll(() => path(page)).toBe('/still/#/still/pages/b');
	await tab(page, 'B').first().click();
	// What is not a page of the site is not opened
	await page.evaluate(() => window.location.hash = '//elsewhere.example/');
	await expect(tabs(page)).toHaveCount(2);

	const [other] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Alt+o')]);
	await expect(tabs(other)).toHaveCount(1);
	expect(path(other)).toMatch(/^\/still\/#\/still\/pages\//);
});
