/**
 * The windows of one session: the main one, and those a tab was moved to. They speak by messages, checked like any
 * other. An opened window tells the main one what it holds, so that the main one knows every tab there is, can bring
 * any of them forward, and takes them back when the other is closed.
 */
import { fromPeer, isNames, toPeer, type FarTab, type PeerMessage } from './protocol.ts';

/** An opened window is known by its name, which it keeps through a reload */
const PREFIX = 'tabbydock:';
/** What the main window says on the session's channel as it starts */
const HERE = 'here';

export interface Windows {
	/** Whether this is a window a tab was moved to */
	isOpened: boolean;
	/** Under what this window keeps its state for a reload */
	sessionKey: string;
	/** What this window is to start with: what it kept before a reload or, the first time, what it was opened with */
	kept(): string | null;
	/** Opens a window that holds [saved]; false when the browser does not let it */
	open(saved: unknown, address: string, box: { left: number; top: number; width: number; height: number }): boolean;
	/** Tells the other windows, if there are any, what this one holds now */
	tell<Saved>(getSaved: () => Saved, tabsOf: (saved: Saved) => FarTab[]): void;
	/** The tabs open in the other windows */
	elsewhere(): FarTab[];
	/** Shows a tab of another window */
	show(tab: string): void;
	/** Gives [saved] back to the main window and closes this one; false when the main window is gone */
	giveBack(saved: unknown): boolean;
	/** Tells every other shell of this session that the options are others, of [version] when it is known */
	refreshed(version: string | null): void;
	/** Tells every other shell of this session that what the application keeps under [names] has changed */
	changed(names: string[]): void;
	destroy(): void;
}

export interface WindowsEvents {
	/** Another window asks for a tab of this one */
	onShow(tab: string): void;
	/** Tabs that were in a window now closed */
	onReturn(saved: unknown): void;
	/** The tabs elsewhere are others, or a window has just come and is to be told what there is here */
	onChange(): void;
	/** What an opened window holds, from what it says it does */
	tabsOf(saved: unknown): FarTab[];
	/** Another shell of the session has taken new options, of [version] when it is known */
	onRefreshed(version: string | null): void;
	/** A page of another shell of the session said that these have changed */
	onChanged(names: string[]): void;
}

export function createWindows(origin: string, key: string, events: WindowsEvents): Windows {
	const isOpened = window.name.startsWith(PREFIX);
	const listening = new AbortController();
	const { signal } = listening;
	const sessionKey = (name: string): string => 'tabbydock:' + key + ':session:' + name;
	const channel = new BroadcastChannel('tabbydock:' + key);
	/** The windows opened from this one, by name */
	const opened = new Map<string, { view: Window; saved: unknown; tabs: FarTab[]; isWatched: boolean }>();
	/** What the main window says is open in the others */
	let told: FarTab[] = [];
	/** Whether this window's own lock is held: from then on, its end is noticed */
	let isKnown = !isOpened;
	/** The last thing each window was told, not to be said twice: two windows would answer each other for ever */
	const said = new Map<Window, string>();
	const sayOnce = (to: Window, message: PeerMessage): void => {
		const text = JSON.stringify(message);
		if (said.get(to) !== text)
			toPeer(to, origin, message);
		said.set(to, text);
	};

	const mainShell = (): Window | null => {
		const opener = window.opener as Window | null;
		return isOpened && opener && !opener.closed ? opener : null;
	};

	window.addEventListener('message', event => {
		// Asked of the shell itself and not of a list, since a window opened before this one was loaded again is not in it
		const heard = fromPeer(event, origin, source => isOpened ? source === window.opener : source.opener === window && source.name.startsWith(PREFIX));
		if (!heard)
			return;
		const { from, message } = heard;
		if (message.type === 'show') {
			if (!askFor(message.tab))
				events.onShow(message.tab);
		}
		else if (message.type === 'elsewhere') {
			if (isOpened) {
				told = message.tabs;
				events.onChange();
			}
		}
		else if (!isOpened) {
			const name = from.name;
			if (message.type === 'back') {
				opened.delete(name);
				events.onReturn(message.saved);
			}
			else {
				const known = opened.get(name) ?? { view: from, saved: null, tabs: [], isWatched: false };
				Object.assign(known, { saved: message.saved, tabs: events.tabsOf(message.saved) });
				opened.set(name, known);
				watch(name);
			}
			events.onChange();
		}
	}, { signal });

	/**
	 * An opened window holds a lock of its name for as long as it is there. The browser gives it to this one when the
	 * other goes, however it goes. A window loaded again goes too, but it is not closed: it says so once it is back.
	 */
	function watch(name: string): void {
		const known = opened.get(name)!;
		if (known.isWatched)
			return;
		known.isWatched = true;
		// It has just loaded, and has been told nothing yet
		said.delete(known.view);
		navigator.locks.request(name, { signal }, () => {
			known.isWatched = false;
			if (!known.view.closed || opened.get(name) !== known)
				return;
			opened.delete(name);
			events.onReturn(known.saved);
			events.onChange();
		}).catch(ignoreAbort);
	}

	if (isOpened) {
		navigator.locks.request(window.name, { signal }, () => {
			isKnown = true;
			events.onChange();
			return new Promise<void>(release => signal.addEventListener('abort', () => release()));
		}).catch(ignoreAbort);
		// The main window has loaded again, and knows of no other
		channel.addEventListener('message', event => {
			if (event.data !== HERE)
				return;
			said.clear();
			events.onChange();
		}, { signal });
	}
	else
		channel.postMessage(HERE);
	// The channel reaches the shells of this site alone, and what they say on it is read as no more than this
	channel.addEventListener('message', event => {
		const told = event.data as { refreshed?: unknown; changed?: unknown } | null;
		if (typeof told !== 'object' || told === null)
			return;
		if (told.refreshed === null || typeof told.refreshed === 'string')
			events.onRefreshed(told.refreshed);
		else if (isNames(told.changed))
			events.onChanged(told.changed);
	}, { signal });

	/** Whether [tab] is in a window opened from this one, which is then asked to show it */
	function askFor(tab: string): boolean {
		const holder = [...opened.values()].find(each => each.tabs.some(far => far.id === tab));
		if (holder) {
			holder.view.focus();
			toPeer(holder.view, origin, { type: 'show', tab });
		}
		return holder !== undefined;
	}

	return {
		isOpened,
		sessionKey: sessionKey(window.name),
		kept() {
			const own = sessionKey(window.name);
			const given = takeFrom(mainShell(), own);
			return window.sessionStorage.getItem(own) ?? given;
		},
		open(saved, address, { left, top, width, height }) {
			const name = PREFIX + Array.from(crypto.getRandomValues(new Uint32Array(2)), part => part.toString(36)).join('');
			// Left here for the other to take. The copy of this storage that it starts with is not to be counted on: a
			// browser may make it after the shell has begun
			window.sessionStorage.setItem(sessionKey(name), JSON.stringify(saved));
			const place = [`left=${window.screenX + left}`, `top=${window.screenY + top}`, `width=${width}`, `height=${height}`].map(each => each.replace(/\.\d+/, ''));
			const view = window.open(address, name, ['popup', ...place].join(','));
			if (!view)
				window.sessionStorage.removeItem(sessionKey(name));
			return view !== null;
		},
		tell(getSaved, tabsOf) {
			if (isOpened) {
				const main = mainShell();
				if (main && isKnown)
					sayOnce(main, { type: 'state', saved: getSaved() });
				return;
			}
			if (!opened.size)
				return;
			const tabs = tabsOf(getSaved());
			for (const each of opened.values())
				sayOnce(each.view, { type: 'elsewhere', tabs: [...tabs, ...[...opened.values()].filter(other => other !== each).flatMap(other => other.tabs)] });
		},
		elsewhere: () => isOpened ? mainShell() ? told : [] : [...opened.values()].flatMap(each => each.tabs),
		show(tab) {
			const main = mainShell();
			if (main) {
				main.focus();
				toPeer(main, origin, { type: 'show', tab });
			}
			else
				askFor(tab);
		},
		giveBack(saved) {
			const main = mainShell();
			if (!main)
				return false;
			toPeer(main, origin, { type: 'back', saved });
			main.focus();
			window.close();
			return true;
		},
		refreshed: version => channel.postMessage({ refreshed: version }),
		changed: names => channel.postMessage({ changed: names }),
		destroy() {
			listening.abort();
			channel.close();
		},
	};
}

/** What [from] has left under [key], which it then has no more */
function takeFrom(from: Window | null, key: string): string | null {
	try {
		const given = from?.sessionStorage.getItem(key) ?? null;
		from?.sessionStorage.removeItem(key);
		return given;
	}
	catch (error) {
		// Opened by a page of another origin, under a name like ours: it has nothing to give
		if (error instanceof DOMException && error.name === 'SecurityError')
			return null;
		throw error;
	}
}

function ignoreAbort(error: unknown): void {
	if (!(error instanceof DOMException && error.name === 'AbortError'))
		throw error;
}
