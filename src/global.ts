/**
 * The built file for an application with no build step. It makes the shell in the element marked `data-tabbydock`,
 * with the options written as JSON in that element: data, which a content security policy with no inline scripts
 * allows. The library is also there as `Tabbydock`, and that shell as `Tabbydock.dock`.
 */
import { browserStorage } from './storage.ts';
import { createTabbydock, type Tabbydock, type TabbydockOptions } from './tabbydock.ts';

export * from './index.ts';

/** In JSON a storage is a name: whose layouts these are, kept in the browser */
type WrittenOptions = Omit<TabbydockOptions, 'storage'> & { storage?: string };

function mount(element: HTMLElement | null): Tabbydock | null {
	if (!element)
		return null;
	const { storage, ...options } = JSON.parse(element.querySelector('script[type="application/json"]')?.textContent ?? '{}') as WrittenOptions;
	return createTabbydock(element, { ...options, storage: storage === undefined ? undefined : browserStorage(storage) });
}

/** The shell made from the page's HTML, null with none */
export const dock = mount(document.querySelector<HTMLElement>('[data-tabbydock]'));
