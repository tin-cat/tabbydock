/** Where a click on a link goes, decided from the click alone */
import { tabAddress, webAddress, type Site } from './addresses.ts';

export type LinkRoute =
	/** The browser does with it what it always does */
	| { to: 'page' }
	/** A tab of the shell: in front, or behind the one shown */
	| { to: 'tab'; address: string; background: boolean }
	/** Out of the application: a tab of the browser */
	| { to: 'browser'; address: string };

export interface LinkClick {
	/** The link's full address, its target and whether it downloads */
	href: string;
	target: string;
	isDownload: boolean;
	button: number;
	ctrlKey: boolean;
	metaKey: boolean;
	shiftKey: boolean;
	altKey: boolean;
	/** The path of the view the link is in (a tab open only once, meant to stay); null in an ordinary tab */
	viewPath: string | null;
}

/**
 * - Ctrl click (Cmd on a Mac) and the middle button open a tab of the shell behind the current one, in front with Shift.
 * - A link that asks for a new window (`target="_blank"`) opens a tab of the shell in front.
 * - In a view, a plain click on a link that leads to another path opens a tab, and the view stays.
 * - A plain click on a link out of the application opens a tab of the browser, and the tab stays where it is.
 */
export function routeLink(click: LinkClick, site: Site, isMac: boolean): LinkRoute {
	const isNewTab = click.button === 1 || (click.button === 0 && (isMac ? click.metaKey : click.ctrlKey));
	const isPlain = click.button === 0 && !click.ctrlKey && !click.metaKey && !click.shiftKey && !click.altKey;
	if (click.isDownload || (!isNewTab && !isPlain))
		return { to: 'page' };

	const target = click.target.toLowerCase();
	const address = tabAddress(site, click.href);
	if (address !== null) {
		if (isNewTab)
			return { to: 'tab', address, background: !click.shiftKey };
		const leavesView = click.viewPath !== null && (target === '' || target === '_self') && address.split(/[?#]/)[0] !== click.viewPath;
		return target === '_blank' || leavesView ? { to: 'tab', address, background: false } : { to: 'page' };
	}
	const outside = isPlain && (target === '' || target === '_self') ? webAddress(click.href, site.origin) : null;
	return outside === null ? { to: 'page' } : { to: 'browser', address: outside };
}
