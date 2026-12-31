/** What a page shows has changed in another tab: which pages are loaded again, which are told, and which are left */
import type { Page } from '@playwright/test';
import { expect, openDesk, openTabs, pageOf, settled, tab, test } from './shared.ts';

const data = (title: string, shows = '', changed = ''): string => `/desk/data?title=${title}&shows=${encodeURIComponent(shows)}&changed=${encodeURIComponent(changed)}`;
/** Leaves something in the page of a tab that is gone when the page is loaded again */
const mark = (page: Page, name: string): Promise<void> => pageOf(page, name).locator('body').evaluate(body => void (body.dataset.kept = 'yes'));
const isKept = (page: Page, name: string): Promise<boolean> => pageOf(page, name).locator('body').evaluate(body => body.dataset.kept === 'yes');
const state = (page: Page): Promise<Record<string, string>> => page.evaluate(() => Object.fromEntries((window as any).dock.state.tabs.map((each: any) =>
	[each.title, [each.isShown ? 'shown' : 'hidden', each.isAsleep && 'asleep', each.isStale && 'stale'].filter(Boolean).join(', ')])));

/** How many times each page of the data was asked for, by its title */
function countAsked(page: Page): (title: string) => number {
	const asked: string[] = [];
	page.context().on('request', request => {
		const { pathname, searchParams } = new URL(request.url());
		if (pathname === '/desk/data' && request.frame().parentFrame())
			asked.push(searchParams.get('title')!);
	});
	return title => asked.filter(each => each === title).length;
}

test('the page that follows a change has those that show it loaded again: now on screen, when shown if not, and no other', async ({ page }) => {
	await openDesk(page);
	const asked = countAsked(page);
	await openTabs(page, [data('Hidden', 'orders people')]);
	await openTabs(page, [data('Beside', 'orders')], { area: 'right' });
	await openTabs(page, [data('Other', 'people')], { area: 'bottom' });
	for (const name of ['Beside', 'Other'])
		await mark(page, name);

	// It shows the orders itself, and is not loaded again: it was made after they changed
	await openTabs(page, [data('Saved', 'orders', 'orders order:7')]);
	await expect.poll(() => isKept(page, 'Beside')).toBe(false);
	await settled(page);
	expect(await isKept(page, 'Other')).toBe(true);
	expect(await state(page)).toEqual({ Home: 'hidden', Hidden: 'hidden, asleep', Beside: 'shown', Other: 'shown', Saved: 'shown' });
	expect(['Hidden', 'Beside', 'Other', 'Saved'].map(asked)).toEqual([1, 2, 1, 1]);

	await tab(page, 'Hidden').click();
	await settled(page);
	expect(asked('Hidden')).toBe(2);
});

test('a page with work in it is left as it is, its tab says it is out of date, and its next page says it no more', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, [data('Typed', 'orders')], { area: 'right' });
	await pageOf(page, 'Typed').locator('#typed').fill('Half a filter');
	await openTabs(page, [data('Saved', '', 'orders')]);

	// By its address: out of date, its tab is called another way
	const typed = page.frames().find(frame => frame.url().includes('title=Typed'))!;
	await expect(page.getByRole('tab', { name: /^Typed/ })).toHaveAccessibleName('Typed (out of date)');
	await expect(typed.locator('#typed')).toHaveValue('Half a filter');
	expect((await state(page)).Typed).toBe('shown, stale');
	await typed.evaluate(() => window.location.reload());
	await expect(page.getByRole('tab', { name: /^Typed/ })).toHaveAccessibleName('Typed');
	expect((await state(page)).Typed).toBe('shown');
});

test('two pages that each say the other one is out of date do not load each other without end', async ({ page }) => {
	await openDesk(page);
	const asked = countAsked(page);
	await openTabs(page, [data('One', 'orders', 'orders')]);
	await openTabs(page, [data('Two', 'orders', 'orders')], { area: 'right' });
	await expect.poll(() => asked('One')).toBe(2);
	await settled(page);
	// Long enough for another round, if there were one
	await openTabs(page, ['/desk/long'], { area: 'bottom' });
	expect(['One', 'Two'].map(asked)).toEqual([2, 1]);
});

test('a page that sees to it itself is told and not loaded again, whoever says it: a mark, a script, the application', async ({ page }) => {
	await openDesk(page);
	await openTabs(page, ['/desk/own'], { area: 'right' });
	await mark(page, 'Own');
	const own = page.frames().find(frame => frame.url().endsWith('/desk/own'))!;
	const heard = async (said: string): Promise<void> => {
		await expect(own.locator('body')).toHaveAttribute('data-kept', 'yes');
		await expect.poll(() => own.title()).toBe('Heard ' + said);
		await own.evaluate(() => void (document.title = 'Own'));
	};

	await openTabs(page, [data('Saved', '', 'people orders')]);
	await heard('orders');
	await pageOf(page, 'Saved').locator('#tell').click();
	await heard('orders');
	await page.evaluate(() => (window as any).dock.changed(['orders', 'people']));
	await heard('orders');
	expect(await page.evaluate(() => {
		try {
			(window as any).dock.changed(['two words']);
			return 'said';
		}
		catch (error) {
			return String(error);
		}
	})).toContain('no spaces');
});

test('a page still on its way when the change came is loaded again once it is there', async ({ page }) => {
	await openDesk(page);
	const asked = countAsked(page);
	let release = (): void => {};
	const held = new Promise<void>(resolve => release = resolve);
	await page.route(url => url.searchParams.get('title') === 'Slow', async route => {
		await held;
		await route.continue();
	}, { times: 1 });
	await page.evaluate(to => void (window as any).dock.open(to, { area: 'right' }), data('Slow', 'orders'));
	await expect.poll(() => asked('Slow')).toBe(1);
	await page.evaluate(() => (window as any).dock.changed(['orders']));
	release();
	await expect.poll(() => asked('Slow')).toBe(2);
	await settled(page);
	expect(asked('Slow')).toBe(2);
});

test('the other shells of the session are told too', async ({ page, context }) => {
	await openDesk(page);
	const other = await context.newPage();
	await other.goto(data('Elsewhere', 'orders'));
	await expect(tab(other, 'Elsewhere')).toBeVisible();
	await settled(other);
	await mark(other, 'Elsewhere');
	await openTabs(page, [data('Saved', '', 'orders')]);
	await expect.poll(() => isKept(other, 'Elsewhere')).toBe(false);
});
