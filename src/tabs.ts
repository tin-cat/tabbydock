/**
 * What a tab is, and its own back and forward: the list of the addresses it has shown, each one reachable by GET.
 * The browser keeps one history for a window and all its frames together, in which a step back in one frame may take
 * others with it; this list is the tab's alone. Functions that take a tab and give back a new one.
 */

/** How a frame came to an address, in the words of the browser's Navigation API */
export type Arrival = 'push' | 'replace' | 'reload' | 'traverse';

export interface Tab {
	id: string;
	title: string;
	/** The name of its icon, which the application draws */
	icon: string | null;
	/** What it is known by when it must be open only once (a view); null for an ordinary tab */
	single: string | null;
	/** The addresses shown, oldest first, and which of them is current */
	history: string[];
	position: number;
	/**
	 * Whether it shows something reached from the current address that has no place in the list: the answer to a form,
	 * which must not be asked for again, or a page out of the application. A step back returns to the current address.
	 */
	isAside: boolean;
}

/** The most addresses a tab remembers */
export const HISTORY_LIMIT = 50;

export function makeTab(id: string, address: string, title: string): Tab {
	return { id, title, icon: null, single: null, history: [address], position: 0, isAside: false };
}

/** The address that brings the tab back to what it shows, never sending a form again */
export function addressOf(tab: Tab): string {
	return tab.history[tab.position]!;
}

export function canStep(tab: Tab, step: -1 | 1): boolean {
	return stepped(tab, step) !== null;
}

/** The position a step back or forward leads to, null when there is none */
export function stepped(tab: Tab, step: -1 | 1): number | null {
	if (step === -1 && tab.isAside)
		return tab.position;
	const position = tab.position + step;
	return position in tab.history ? position : null;
}

/** The tab arrived at [position] of its own list, [address] being where that led (a page may redirect) */
export function arriveByStep(tab: Tab, position: number, address: string): Tab {
	return { ...tab, history: tab.history.with(position, address), position, isAside: false };
}

/** The tab arrived at [address] by itself: a link, a form, a script, or the browser's own back and forward */
export function arrive(tab: Tab, address: string, arrival: Arrival): Tab {
	if (arrival === 'traverse') {
		// The browser's own list went to one of ours: the nearest, or a new one when it has been forgotten
		const nearest = tab.history
			.map((each, position) => ({ position, distance: Math.abs(position - tab.position), isIt: each === address }))
			.filter(each => each.isIt)
			.sort((one, other) => one.distance - other.distance)[0];
		if (nearest)
			return { ...tab, position: nearest.position, isAside: false };
	}
	if (arrival === 'reload' && tab.isAside)
		return tab;
	if (arrival === 'replace' || arrival === 'reload' || address === addressOf(tab))
		return arriveByStep(tab, tab.position, address);
	const history = [...tab.history.slice(0, tab.position + 1), address].slice(-HISTORY_LIMIT);
	return { ...tab, history, position: history.length - 1, isAside: false };
}

/**
 * The tab is sent to [address] as a link followed in it would be, and a step back returns to what it showed. With
 * [isInPlace] what it showed never arrived, and the address takes its place in the list
 */
export function follow(tab: Tab, address: string, isInPlace: boolean): Tab {
	const history = [...tab.history.slice(0, tab.position + (isInPlace ? 0 : 1)), address].slice(-HISTORY_LIMIT);
	return { ...tab, history, position: history.length - 1, isAside: false };
}

/** The tab shows something with no place in its list ([Tab.isAside]). What was ahead is gone, as after any new page */
export function arriveAside(tab: Tab): Tab {
	return { ...tab, history: tab.history.slice(0, tab.position + 1), isAside: true };
}
