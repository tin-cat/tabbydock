import { expect, test as base, type FrameLocator, type Locator, type Page } from '@playwright/test';

/** Any error of the shell or of a page fails the test it happened in */
export const test = base.extend<{ errors: string[] }>({
	errors: [async ({ context }, use) => {
		const errors: string[] = [];
		context.on('weberror', error => errors.push(String(error.error())));
		await use(errors);
		expect(errors).toEqual([]);
	}, { auto: true }],
});
export { expect };

export const tabs = (page: Page): Locator => page.getByRole('tab');
export const shownTab = (page: Page): Locator => page.getByRole('tab', { selected: true });
export const tab = (page: Page, name: string): Locator => page.getByRole('tab', { name, exact: true });
/** The page in front, where one is */
export const screen = (page: Page): FrameLocator => page.locator('.tabbydock-panel:not(.is-hidden) iframe').contentFrame();
/** The page of the tab of that name, which says where it is by itself */
export const pageOf = (page: Page, name: string): FrameLocator => page.getByRole('tabpanel', { name, exact: true, includeHidden: true }).locator('iframe').contentFrame();
export const button = (page: Page, name: string): Locator => page.getByRole('button', { name, exact: true });
export const path = (page: Page): string => new URL(page.url()).pathname + new URL(page.url()).hash;
/** The tabs of each column of an area */
export const strips = (page: Page, area: 'left' | 'top' | 'main' | 'right' | 'bottom'): Promise<string[]> =>
	page.locator('.tabbydock-area--' + area + ' [role=tablist]').evaluateAll(lists => lists.map(list => [...list.querySelectorAll('.tabbydock-tab-title')].map(title => title.textContent).join(' ')));

/** The shell with everything, at [address], with [options] over its own */
export async function openDesk(page: Page, address = '/desk/', options: object = {}): Promise<void> {
	await page.context().addInitScript(given => Object.assign(window, { testOptions: given }), options);
	await page.goto(address);
	await expect(tabs(page).first()).toBeVisible();
	await settled(page);
}

/** Nothing is loading */
export async function settled(page: Page): Promise<void> {
	await expect(page.locator('.is-loading')).toHaveCount(0);
}

/** Opens addresses in tabs in front, one after another */
export async function openTabs(page: Page, addresses: string[], options: object = {}): Promise<void> {
	for (const address of addresses)
		await page.evaluate(([to, how]) => void (window as any).dock.open(to, how), [address, options] as const);
	await settled(page);
}

/** Takes something with the pointer to a point, in a few moves as a hand does */
export async function drag(page: Page, what: Locator, x: number, y: number, isDropped = true): Promise<void> {
	const box = (await what.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 5 });
	if (isDropped)
		await page.mouse.up();
}
