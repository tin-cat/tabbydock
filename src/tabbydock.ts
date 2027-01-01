/** The shell: what is open, where, and everything that changes it */
import { createActions, type Actions } from './actions.ts';
import { tabAddress, webAddress, type Site } from './addresses.ts';
import { createMark, sumAttention, type Attention } from './attention.ts';
import { createBar, type Bar } from './bar.ts';
import {
	addDesktop, colorDesktop, currentDesktop, desktopById, everyTab, goToDesktop, leftBefore, NAME_LIMIT, oneDesktop, placeOf, removeAnywhere, removeDesktop, renameDesktop, showAnywhere, takeToDesktop, withLayout,
	type Desktop, type Desktops, type TabTarget,
} from './desktops.ts';
import { ask, askText, openDialog, openLayouts, openMenu, openShortcuts, type MenuItem, type OpenDialog } from './dialogs.ts';
import { usualColors, type DesktopColor } from './colors.ts';
import { createDock, type Dock, type Placement } from './dock.ts';
import { drawIcon, iconButton, make, type Icons } from './elements.ts';
import { createFrames, type Arrived } from './frames.ts';
import { readFresh } from './fresh.ts';
import {
	addTab, allTabs, AREA_NAMES, areaPane, closeMain, emptyLayout, findTab, focusedTab, foldPane, isBeside, mainTab, moveTab, narrowed,
	paneById, panesAt, resizeParts, resizeSide, showTab, SIDE_NAMES, type AreaName, type Layout, type SideName,
} from './layout.ts';
import { routeLink } from './links.ts';
import { openPalette, type OpenPalette, type PaletteGroup, type PaletteItem } from './palette.ts';
import { fromPage, isAttention, isNames, type FarTab, type PageCommand } from './protocol.ts';
import { createRail, type MenuSection, type Rail, type Screen } from './rail.ts';
import { mergeSaved, readSaved, type SavedLayout, type SavedTab, type SavedShell } from './saved.ts';
import { parse, type LayoutStorage } from './storage.ts';
import { addressOf, arrive, arriveAside, arriveByStep, canStep, follow, makeTab, stepped, type Tab } from './tabs.ts';
import { areaNames, completeTexts, fill, type ActionName, type SomeTexts, type Texts } from './texts.ts';
import { createWindows } from './windows.ts';

/** Something the application can do, offered in the palette and, if it has one, by its shortcut */
export interface Command {
	title: string;
	icon?: string;
	keywords?: string;
	/** Such as `Own+N`: see docs/shortcuts.md */
	shortcut?: string;
	run(): void;
}

/** What the application's search finds: a page, or something to do */
export interface SearchResult {
	title: string;
	detail?: string;
	icon?: string;
	address?: string;
	area?: AreaName;
	run?(): void;
}

/** What may be changed while the shell is open, with update() */
export interface ChangeableOptions {
	/** The application's name, after the tab's in the browser's own title */
	name?: string;
	/** The menu of the rail; with none there is no rail */
	menu?: MenuSection[];
	/** Screens the palette finds besides those of the menu */
	screens?: Screen[];
	commands?: Command[];
	/**
	 * What the palette asks the application. A function; or the address of a page that answers in JSON, a list of
	 * results, to which what was typed is added.
	 */
	search?: string | ((query: string, signal: AbortSignal) => SearchResult[] | Promise<SearchResult[]>);
	/** The shell's words, in the reader's language; English for those not given */
	texts?: SomeTexts;
	/** Other keys for the shell's actions, null for none */
	shortcuts?: Partial<Record<ActionName, string | null>>;
	/** The colours a desktop can be given; eight usual ones when not given, and none to choose with an empty list */
	desktopColors?: DesktopColor[];
	/** How the names of icons are drawn */
	icons?: Icons;
	/** After how many seconds out of sight a tab is put to sleep; 0 for never. Half an hour when not given */
	sleepAfter?: number;
	/** The width under which the shell is laid out for a narrow screen, in pixels */
	narrowBelow?: number;
	/**
	 * Which version of these options this is: any text of the application's that is another when they would be. A page
	 * that says another, with its `tabbydock-refresh` mark, makes the shell ask for them again
	 */
	version?: string;
	/**
	 * Whether a screen chosen in the menu or the palette opens in the tab the one before it opened in, while nothing has
	 * been done in that tab, and not in a tab each time. True when not given
	 */
	reuseTabs?: boolean;
	/**
	 * What the open pages were made with, that the shell's options go with: the language, say. When it becomes another,
	 * the pages that can be are loaded again
	 */
	pagesVersion?: string;
}

export interface TabbydockOptions extends ChangeableOptions {
	/** The address a new tab opens */
	home: string;
	/** The path the application's pages are under; an address out of it opens in a tab of the browser. `/` when not given */
	scope?: string;
	/** Where the layouts are kept between visits; not kept when not given */
	storage?: LayoutStorage;
	/**
	 * Where the address of the tab in front is written in the browser's address bar. `path`, when not given: as it is,
	 * which needs a server that answers every address with the shell. `hash`: after a `#` of the shell's own address,
	 * for a site of files alone, where the shell is one page and each tab's page another.
	 */
	addressBar?: 'path' | 'hash';
	/**
	 * Where the options that can change are asked for again, when a page says they are stale: the address of a page of
	 * this site that answers them in JSON, or a function that gives them
	 */
	refresh?: string | (() => ChangeableOptions | Promise<ChangeableOptions>);
}

export interface OpenOptions {
	area?: AreaName;
	/** Beside the page last worked in, in a column of its own, or above or below it */
	split?: SideName;
	/** Behind the tab shown, loading meanwhile */
	background?: boolean;
	/** Open only once: the tab there is is shown instead. It is never put to sleep */
	single?: boolean;
	/** What it is called until its page says */
	title?: string;
	icon?: string;
}

export interface OpenLayoutOptions {
	/** In a desktop of its own, with the layout's name, and not in place of the tabs on the screen */
	newDesktop?: boolean;
}

/** What is said of a tab to the application */
export interface TabInfo {
	id: string;
	title: string;
	address: string;
	/** The id of the desktop it is in */
	desktop: number;
	area: AreaName;
	isShown: boolean;
	isAsleep: boolean;
	isUnsaved: boolean;
	/** What its page shows has changed since, and it was not loaded again, for the work there is in it */
	isStale: boolean;
	/** Opened from the menu and nothing done in it since: the next screen chosen there opens in it */
	isReusable: boolean;
	/** Whether it asks to be looked at, or for how many things */
	attention: Attention;
}

export interface DesktopInfo {
	id: number;
	name: string;
	/** The id of the colour it has, null with none */
	color: string | null;
	/** Whether it is the one on the screen */
	isCurrent: boolean;
	/** What its tabs ask for, together */
	attention: Attention;
}

export interface ShellInfo {
	/** Those of every desktop */
	tabs: TabInfo[];
	desktops: DesktopInfo[];
	/** The one the rail and the address bar follow */
	mainTab: string | null;
	/** The one the keys and the palette act on */
	focusedTab: string | null;
	isNarrow: boolean;
}

export interface Tabbydock {
	/** Opens [address] in a tab. Its id, or null for an address a tab may not show */
	open(address: string, options?: OpenOptions): string | null;
	/** Closes a tab, asking first when it has unsaved work. Whether it was closed */
	close(tab: string): Promise<boolean>;
	/** Does something the shell's keys and menus do */
	run(action: ActionName): void;
	/** A few characters beside a tab's name, null for none */
	setBadge(tab: string, text: string | null): void;
	/** Asks for a tab to be looked at: with true, or with how many things wait there; false or 0 when it is over */
	setAttention(tab: string, attention: Attention): void;
	/** Shows another desktop, by its id */
	showDesktop(desktop: number): void;
	/** Says something to a screen reader */
	announce(text: string): void;
	/** Changes options while the shell is open; those not named stay */
	update(options: ChangeableOptions): void;
	/** Asks the application for its options again, with the `refresh` it gave, and takes them. Fails when they cannot be had */
	refresh(): Promise<void>;
	/** Says that what the application keeps under these names has changed: the pages that show it are loaded again */
	changed(names: string[]): void;
	saveLayout(name: string): Promise<void>;
	/** Opens a saved layout. False when there is none of that name, or a tab with unsaved work was kept open */
	openLayout(name: string, options?: OpenLayoutOptions): Promise<boolean>;
	readonly state: ShellInfo;
	/** The parts of the shell the application fills: over the menu, under it, and in the bar at the bottom */
	readonly brand: HTMLElement;
	readonly foot: HTMLElement;
	readonly status: HTMLElement;
	/** `change`: a tab opened, closed, moved, shown or renamed. `error`: layouts or a search failed. Gives what stops it */
	on(event: 'change', listener: (state: ShellInfo) => void): () => void;
	on(event: 'error', listener: (error: unknown) => void): () => void;
	/** `changed`: a page, the application or another shell of the session said that what is kept under these names has changed */
	on(event: 'changed', listener: (names: string[]) => void): () => void;
	/** Takes the shell out of its element, with everything it listens to */
	destroy(): void;
}

/** A tab, with what is only known while its page is there */
interface OpenTab extends Tab {
	badge: string | null;
	/** What its page asks for, and what the application asks for it, which counts for more */
	attention: Attention;
	givenAttention: Attention;
	isLoading: boolean;
	isUnsaved: boolean;
	/** Whether its page has the page's script, and so says when it has unsaved work */
	isHeard: boolean;
	commands: PageCommand[];
	/** How far it was scrolled when it was put to sleep */
	scroll: [number, number];
	/** Its address names a place in its page and was followed there: it loads at that place, not where it was scrolled */
	isToPlace: boolean;
	/** Since when it is out of sight, null on screen */
	hiddenSince: number | null;
	/** What its page shows, by names of the application's */
	shows: string[];
	/** Its page sees to it itself when what it shows changes, and is not loaded again */
	isOwn: boolean;
	/** What it shows has changed, and it has work in it that loading it again would lose */
	isStale: boolean;
	/** The shell is loading it again because what it showed had changed: what that page says has changed is old news */
	isAgain: boolean;
	/** What changed while its page was on its way, which may have been made before */
	missed: string[];
	/** Opened from the menu and nothing done in it since: the next screen chosen there opens in it */
	isReusable: boolean;
	/** The screen it was sent to has not arrived: nothing of it was seen, and the next one takes its place in the list */
	isComing: boolean;
}

/** How long changes rest before they are written, in milliseconds */
const REST = 400;
/** The most closed tabs that can be opened again */
const CLOSED_LIMIT = 20;

export function createTabbydock(element: HTMLElement, given: TabbydockOptions): Tabbydock {
	if (window.frameElement?.closest('.tabbydock'))
		throw new Error('Tabbydock: a tab was answered with the shell itself. The server must answer a request for a frame (Sec-Fetch-Dest: iframe) with the page alone.');

	const options: TabbydockOptions = { ...given };
	const site: Site = { origin: window.location.origin, scope: options.scope ?? '/' };
	const givenHome = tabAddress(site, options.home);
	/** The shell's own page, when the address of the tab in front is written after its `#` */
	const ownPage = options.addressBar === 'hash' ? window.location.pathname + window.location.search : null;
	/** What the address bar asks for, and what it is given to say that a tab is in front */
	const askedAddress = (): string | null => tabAddress(site, ownPage === null ? window.location.href : window.location.hash.slice(1));
	const barAddress = (address: string): string => ownPage === null ? address : ownPage + '#' + address;
	if (givenHome === null)
		throw new Error('Tabbydock: the home address "' + options.home + '" is not a page of this site under "' + site.scope + '".');
	const home: string = givenHome;
	if (typeof options.refresh === 'string' && (!URL.canParse(options.refresh, window.location.href) || new URL(options.refresh, window.location.href).origin !== site.origin))
		throw new Error('Tabbydock: the options are asked for again at "' + options.refresh + '", which is not an address of this site.');
	const storage = options.storage ?? null;
	const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
	const listening = new AbortController();
	const { signal } = listening;

	const tabs = new Map<string, OpenTab>();
	const closed: { saved: SavedTab; desktop: number; area: AreaName; pane: number }[] = [];
	const listeners = { change: new Set<(state: ShellInfo) => void>(), error: new Set<(error: unknown) => void>(), changed: new Set<(names: string[]) => void>() };
	let desktops: Desktops = oneDesktop();
	/** The desktops that were on the screen before this one, the latest first */
	let left: number[] = [];
	let isRailFolded = false;
	let isNarrow = false;
	let lastState = '';

	// The parts the application fills, with what its HTML has put in the element for them
	const part = (name: 'brand' | 'foot' | 'status'): HTMLElement =>
		make('div', 'tabbydock-' + name, {}, [...element.querySelectorAll('[data-tabbydock-' + name + ']')]);
	const [brand, foot, status] = [part('brand'), part('foot'), part('status')];

	const dockElement = make('div', 'tabbydock-dock');
	const body = make('div', 'tabbydock-body', {}, [dockElement]);
	const layer = make('div', 'tabbydock-frames');
	const live = make('div', 'tabbydock-hidden', { 'aria-live': 'polite' });
	element.classList.add('tabbydock');
	element.replaceChildren(body, layer, live);

	const windows = createWindows(site.origin, site.scope + ':' + (storage?.key ?? ''), {
		onShow: tab => {
			if (tabs.has(tab)) {
				window.focus();
				show(tab);
			}
		},
		onReturn: takeBack,
		onChange: render,
		tabsOf: saved => farTabs(readSaved(saved, site)),
		// Told by a shell that has them already: this one asks for itself, and tells nobody
		onRefreshed: version => {
			if (options.refresh !== undefined && (version === null || version !== options.version))
				refresh(version, null, true).catch(onRefreshError);
		},
		onChanged: names => tellChanged(names, null, true),
	});
	element.classList.toggle('is-opened', windows.isOpened);

	const frames = createFrames(layer, site, {
		onArrive,
		onLeave: id => {
			const tab = tabs.get(id)!;
			Object.assign(tab, { isLoading: true, isUnsaved: false, isHeard: false, commands: [], attention: false, isOwn: false, missed: [] });
			render();
		},
		onFocus: tab => {
			if (focusedTab(layout()) !== tab)
				change(showTab(layout(), tab));
		},
		onClick: onLinkClick,
		onTouch: id => keep(tabs.get(id)),
		onKey,
	});

	/* What is drawn around the pages. Made again as a whole when the words, the menu or the keys are others: the pages,
	   which are in a layer of their own, are not touched */

	interface Chrome {
		texts: Texts;
		actions: Actions;
		dock: Dock;
		rail: Rail | null;
		bar: Bar;
		backButton: HTMLButtonElement;
	}
	let chrome = createChrome();
	let drawer: OpenDialog | null = null;
	let palette: OpenPalette | null = null;

	function createChrome(): Chrome {
		const texts = completeTexts(options.texts);
		const actions = createActions({
			texts, isMac, shortcuts: options.shortcuts ?? {}, commands: options.commands ?? [],
			shell: {
				layout,
				shownLayout,
				tab: id => tabs.get(id)!,
				hasRail: () => hasRail(),
				hasStorage: () => storage !== null && !windows.isOpened,
				hasClosed: () => closed.length > 0,
				isOpened: windows.isOpened,
				isNarrow: () => isNarrow,
				isRailFocused: () => chrome.rail?.element.contains(document.activeElement) ?? false,
				openPalette: () => showPalette(), openShortcuts: showShortcuts, openLayouts: showLayouts, openTabMenu,
				newTab: () => newTab(paneById(layout(), layout().focusedPane)?.id ?? null, focusedArea(), null),
				close: id => void close(id, false),
				reopen, show, step, reload, duplicate, move, moveAlong, popOut, bringBack: () => void bringBack(),
				hasDesktops: () => desktops.list.length > 1,
				lastDesktop: () => left[0] ?? null,
				newDesktop, stepDesktop, switchTo, openDesktopsFor, nextAttention,
				renameDesktop: () => void rename(desktops.current),
				hasColors: () => colors().length > 0,
				colorDesktop: () => openColors(desktops.current, chrome.bar.desktopElement(desktops.current)),
				closeDesktop: () => void closeDesktop(desktops.current),
				focusRail: () => (chrome.rail?.element.querySelector<HTMLElement>('[aria-current], .tabbydock-rail-item, .tabbydock-rail-search'))?.focus(),
				foldRail, change: next => keepingFocus(() => change(next)),
			},
		});
		const dock = createDock(element, dockElement, texts, {
			getTab: id => {
				const tab = tabs.get(id)!;
				return {
					title: tab.title, icon: tab.icon, badge: tab.badge, attention: attentionOf(tab), isUnsaved: tab.isUnsaved, isStale: tab.isStale, isReusable: tab.isReusable, isLoading: tab.isLoading, isAsleep: !frames.has(id),
					canGoBack: canStep(tab, -1), canGoForward: canStep(tab, 1),
				};
			},
			drawIcon: name => drawIcon(options.icons, name),
			endButton: area => area === 'main' && windows.isOpened ? chrome.backButton : null,
			canDrag: () => !isNarrow,
			onShow: show,
			onClose: (id, isByKey) => void close(id, isByKey),
			onStep: step,
			onNewTab: newTab,
			onCloseMain: () => {
				change(closeMain(layout()));
				chrome.dock.focusTab(mainTab(layout())!);
			},
			onMenu: openTabMenu,
			landingOutside(_, x, y) {
				const at = chrome.bar.desktopAt(x, y);
				if (!at)
					return undefined;
				return at.desktop === desktops.current ? null : { target: { kind: 'desktop', desktop: at.desktop }, box: at.box, isBetween: false };
			},
			onMove: move,
			onFold: pane => change(foldPane(layout(), pane)),
			// The keys stay in the button that was pressed
			onUnfold: tab => change(showTab(layout(), tab)),
			onSizes: (part, before, size) => change(resizeParts(layout(), part, before, size)),
			onAreaSize: (area, size) => change(resizeSide(layout(), area, size)),
			onPlace,
		});
		const menu = options.menu ?? [];
		const rail = menu.length && !windows.isOpened ? createRail({
			menu, icons: options.icons, texts, brand, foot, paletteKeys: actions.keysOf('palette'),
			onOpen: (screen, isBehind) => closingDrawer(() => openScreen(screen, isBehind)),
			onPalette: () => closingDrawer(() => showPalette()),
			onFold: foldRail,
		}) : null;
		const bar = createBar({
			texts, status,
			hasLayouts: storage !== null && !windows.isOpened,
			hasMenu: rail !== null,
			hasDesktops: !windows.isOpened,
			onMenu: () => {
				rail!.render(false, currentPath());
				drawer = openDialog(element, 'tabbydock-drawer', texts.menu, [rail!.element], () => drawer = null);
			},
			onAction: name => actions.run(name),
			onDesktop: switchTo,
			onDesktopMenu: openDesktopMenu,
			onDesktops: openDesktops,
		});
		return {
			texts, actions, dock, rail, bar,
			backButton: iconButton('bringBack', texts.actions.bringBack, () => void bringBack()),
		};
	}

	function closingDrawer(then: () => void): void {
		if (drawer)
			drawer.close(then);
		else
			then();
	}

	/** The layout of the desktop on the screen */
	function layout(): Layout {
		return currentDesktop(desktops).layout;
	}
	/** The name it was given; with none, one with its place among them, from 1 on */
	const nameOf = ({ id, name }: Desktop): string =>
		name || fill(chrome.texts.desktopName, { number: String(desktops.list.findIndex(each => each.id === id) + 1) });
	const colors = (): DesktopColor[] => options.desktopColors ?? usualColors(chrome.texts);
	/** One alone has none: nothing in the shell speaks of it, to choose another */
	const colorOf = ({ color }: Desktop): DesktopColor | null => desktops.list.length > 1 ? colors().find(each => each.id === color) ?? null : null;
	const attentionOf = (tab: OpenTab): Attention => tab.givenAttention || tab.attention;
	const attentionIn = (ids: readonly string[]): Attention => sumAttention(ids.map(id => attentionOf(tabs.get(id)!)));
	const hasRail = (): boolean => chrome.rail !== null && !isNarrow;
	const focusedArea = (): AreaName => findTab(layout(), focusedTab(layout()) ?? '')?.area ?? 'main';
	const newId = (): string =>
		// Not crypto.randomUUID(), which a page served without HTTPS does not have
		Array.from(crypto.getRandomValues(new Uint32Array(2)), each => each.toString(36)).join('');

	/** The layout as it is drawn: whole, or what a narrow screen has room for */
	function shownLayout(): Layout {
		return isNarrow ? narrowed(layout()) : layout();
	}

	function change(next: Layout): void {
		changeAll(withLayout(desktops, desktops.current, next));
	}

	function changeAll(next: Desktops): void {
		const isOther = next.current !== desktops.current;
		left = leftBefore(left, desktops, next);
		desktops = next;
		render();
		if (isOther)
			announce(fill(chrome.texts.saidDesktop, { desktop: nameOf(currentDesktop(desktops)) }));
	}

	function currentPath(): string | null {
		const main = mainTab(layout());
		return main === null ? null : new URL(addressOf(tabs.get(main)!), site.origin).pathname;
	}

	function render(): void {
		const { dock, rail, bar } = chrome;
		wearColor(colorOf(currentDesktop(desktops)));
		dock.render(shownLayout());
		// On a narrow screen the rail is in its drawer while that is open, and nowhere otherwise
		if (hasRail()) {
			rail!.render(isRailFolded, currentPath());
			if (rail!.element.parentElement !== element)
				element.prepend(rail!.element);
		}
		else if (rail?.element.parentElement === element)
			rail.element.remove();
		bar.render({
			isNarrow,
			desktops: desktops.list.map(each => {
				const inside = allTabs(each.layout);
				return { id: each.id, name: nameOf(each), color: colorOf(each)?.color ?? null, attention: attentionIn(inside), isUnsaved: inside.some(id => tabs.get(id)!.isUnsaved) };
			}),
			desktop: desktops.current,
		});
		if (bar.element.parentElement !== body)
			body.append(bar.element);

		const main = mainTab(layout());
		const tab = main === null ? null : tabs.get(main)!;
		// The address of the tab in front, so that a reload and a copied address lead to it
		const address = tab ? addressOf(tab) : home;
		if (isStarted && askedAddress() !== address)
			window.history.replaceState(window.history.state, '', barAddress(address));
		document.title = [tab?.title, options.name].filter(Boolean).join(' - ');
		scheduleSleep();
		if (isStarted) {
			windows.tell(snapshot, farTabs);
			remember();
		}
		tellChange();
	}

	/** The accent of the shell is the colour of the desktop on the screen */
	let worn: DesktopColor | null = null;
	function wearColor(next: DesktopColor | null): void {
		if (next?.color === worn?.color && next?.text === worn?.text)
			return;
		worn = next;
		for (const [name, value] of [['--tabbydock-accent', next?.color], ['--tabbydock-accent-text', next?.text]] as const)
			if (value)
				element.style.setProperty(name, value);
			else
				element.style.removeProperty(name);
	}

	function state(): ShellInfo {
		return {
			tabs: desktops.list.flatMap(desktop => AREA_NAMES.flatMap(area => panesAt(desktop.layout, area).flatMap(pane => pane.tabs.map((id): TabInfo => {
				const tab = tabs.get(id)!;
				const isShown = desktop.id === desktops.current && pane.shown === id;
				return { id, title: tab.title, address: addressOf(tab), desktop: desktop.id, area, isShown, isAsleep: !frames.has(id), isUnsaved: tab.isUnsaved, isStale: tab.isStale, isReusable: tab.isReusable, attention: attentionOf(tab) };
			})))),
			desktops: desktops.list.map(each => ({ id: each.id, name: nameOf(each), color: colorOf(each)?.id ?? null, isCurrent: each.id === desktops.current, attention: attentionIn(allTabs(each.layout)) })),
			mainTab: mainTab(layout()),
			focusedTab: focusedTab(layout()),
			isNarrow,
		};
	}

	function tellChange(): void {
		const now = state();
		const text = JSON.stringify(now);
		if (text !== lastState) {
			lastState = text;
			listeners.change.forEach(listener => listener(now));
		}
	}

	function onError(error: unknown): void {
		if (listeners.error.size)
			listeners.error.forEach(listener => listener(error));
		else
			console.error(error);
	}

	function announce(text: string): void {
		live.replaceChildren(make('p', '', {}, [text]));
	}

	/** The pages put over their places. A tab that comes on screen asleep, or never loaded, is loaded now */
	function onPlace(placements: Map<string, Placement>): void {
		let isWoken = false;
		for (const [id, tab] of tabs) {
			const placement = placements.get(id);
			if (placement?.isShown) {
				tab.hiddenSince = null;
				if (!frames.has(id)) {
					frames.load(id, addressOf(tab), tab.isToPlace ? undefined : tab.scroll);
					tab.isToPlace = false;
					tab.isLoading = isWoken = true;
				}
			}
			else
				tab.hiddenSince ??= Date.now();
			if (placement)
				frames.place(id, placement.slot, placement.isShown);
			else
				frames.hide(id);
		}
		if (isWoken)
			chrome.dock.render(shownLayout());
	}

	/* Sleeping tabs */

	let sleepTimer: ReturnType<typeof setTimeout> | undefined;

	/** Whether nothing is lost with the page of [tab]: its page would say so, and nothing was touched in it */
	function canSleep(tab: OpenTab): boolean {
		return frames.has(tab.id) && tab.hiddenSince !== null && tab.single === null && tab.isHeard && !tab.isUnsaved && !tab.isLoading && !tab.isAside && !frames.isTouched(tab.id);
	}

	function scheduleSleep(): void {
		clearTimeout(sleepTimer);
		const after = (options.sleepAfter ?? 1800) * 1000;
		const since = [...tabs.values()].filter(canSleep).map(tab => tab.hiddenSince!);
		if (after <= 0 || !since.length)
			return;
		sleepTimer = setTimeout(() => {
			for (const tab of tabs.values())
				if (canSleep(tab) && tab.hiddenSince! + after <= Date.now())
					unload(tab);
			render();
		}, Math.max(0, Math.min(...since) + after - Date.now()));
	}

	function unload(tab: OpenTab): void {
		tab.scroll = frames.scrollOf(tab.id) ?? tab.scroll;
		frames.remove(tab.id);
		Object.assign(tab, { isLoading: false, isUnsaved: false, isHeard: false, commands: [] });
	}

	/* What is kept for a reload and between visits */

	function saveTab(tab: OpenTab): SavedTab {
		const { id, title, icon, single, history, position, attention } = tab;
		return { id, title, icon, single, history, position, attention, scroll: frames.scrollOf(id) ?? tab.scroll };
	}

	function snapshot(): SavedShell {
		return { version: 1, tabs: [...tabs.values()].map(saveTab), desktops, isRailFolded };
	}

	function farTabs(saved: SavedShell | null): FarTab[] {
		return (saved?.tabs ?? []).map(({ id, title, icon, single }) => ({ id, title, icon, single }));
	}

	let rememberTimer: ReturnType<typeof setTimeout> | undefined;
	let isWriting = false;
	let isWriteDue = false;

	function remember(): void {
		clearTimeout(rememberTimer);
		rememberTimer = setTimeout(() => {
			writeSession();
			void writeLast();
		}, REST);
	}

	function writeSession(): void {
		const saved = snapshot();
		window.sessionStorage.setItem(windows.sessionKey, JSON.stringify(saved));
	}

	/** One at a time, so that an old one never arrives after a new one */
	async function writeLast(): Promise<void> {
		if (!storage || windows.isOpened)
			return;
		if (isWriting) {
			isWriteDue = true;
			return;
		}
		isWriting = true;
		try {
			await storage.writeLast(snapshot());
		}
		catch (error) {
			onError(error);
		}
		isWriting = false;
		if (isWriteDue) {
			isWriteDue = false;
			void writeLast();
		}
	}

	window.addEventListener('pagehide', () => {
		if (!isStarted)
			return;
		clearTimeout(rememberTimer);
		writeSession();
		isWriting = false;
		void writeLast();
	}, { signal });

	function makeOpenTab(id: string, address: string, title: string): OpenTab {
		return { ...makeTab(id, address, title), badge: null, attention: false, givenAttention: false, isLoading: false, isUnsaved: false, isHeard: false, commands: [], scroll: [0, 0], isToPlace: false, hiddenSince: null, shows: [], isOwn: false, isStale: false, isAgain: false, missed: [], isReusable: false, isComing: false };
	}

	/** A saved tab in the shell's list, its page not loaded until it is on screen */
	function addSaved(saved: SavedTab): void {
		tabs.set(saved.id, { ...makeOpenTab(saved.id, saved.history[saved.position]!, saved.title || chrome.texts.untitled), ...saved });
	}

	/** Tabs that were in another window, in the main area behind what is shown there; those already here are not repeated */
	function takeBack(raw: unknown): void {
		const saved = readSaved(raw, site);
		const back = (saved?.tabs ?? []).filter(tab => !tabs.has(tab.id));
		if (!back.length)
			return;
		back.forEach(addSaved);
		change(back.reduce((next, tab) => addTab(next, tab.id, { background: tab !== back.at(-1) }), layout()));
		window.focus();
	}

	/* The start: what this browser tab had before a reload; else, in the only window open, what was left last time */

	let isStarted = false;
	/** Whether the person came to the shell's address, by a link or by writing it, and the browser did not come back to it by itself */
	const isFollowed = !windows.isOpened && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate';

	async function start(): Promise<void> {
		const own = readSaved(parse(windows.kept()), site);
		if (own?.tabs.length)
			return begin(own);
		if (!storage || windows.isOpened)
			return begin(null);
		try {
			const isOnly = await isOnlyWindow('tabbydock:' + site.scope + ':' + storage.key + ':main', signal);
			begin(isOnly ? readSaved(await storage.readLast(), site) : null);
		}
		catch (error) {
			onError(error);
			begin(null);
		}
	}

	function begin(saved: SavedShell | null): void {
		if (signal.aborted)
			return;
		if (saved) {
			// The application may have opened tabs while the storage answered: they are kept, in front
			const early = [...tabs.keys()];
			saved.tabs.filter(tab => !tabs.has(tab.id)).forEach(addSaved);
			desktops = saved.desktops;
			desktops = withLayout(desktops, desktops.current, early.reduce((next, id) => addTab(next, id), layout()));
			isRailFolded = saved.isRailFolded;
		}
		isStarted = true;
		element.classList.remove('is-starting');
		showAsked(false);
	}

	/**
	 * The page the address bar asks for is in front: in the tab that has it, or in a new one. As the shell starts, the
	 * home address asks for nothing: the tabs that were there are. [isChange]: the address was changed while it was open.
	 */
	function showAsked(isChange: boolean): void {
		const asked = askedAddress();
		const main = mainTab(layout());
		const isAny = asked === null || (asked === home && !isChange);
		const isThere = tabs.size > 0 && (isAny || (main !== null && addressOf(tabs.get(main)!) === asked));
		const address = asked ?? home;
		const same = isThere ? isAny ? null : tabs.get(main!)! : [...tabs.values()].find(tab => addressOf(tab) === address);
		// As a browser does: a reload shows a page where it was, an address that was followed shows the place it names
		if (same && !isChange && isFollowed && address.includes('#'))
			same.isToPlace = true;
		if (isThere)
			return render();
		if (same)
			changeAll(showAnywhere(desktops, same.id));
		else
			openTab(address, {});
	}

	/* What is done to the tabs */

	interface NewTab extends OpenOptions {
		pane?: number | null;
		/** The view it is (Tab.single) */
		view?: string;
		/** The desktop it goes in, that on the screen when not given. It does not come on the screen for it */
		desktop?: number;
		/** Chosen in the menu ([OpenTab.isReusable]) */
		reusable?: boolean;
	}

	function openTab(address: string, { area, pane = null, split, background: isBehind = false, title, icon, view, desktop = desktops.current, reusable: isReusable = false }: NewTab): string {
		const id = newId();
		const tab = makeOpenTab(id, address, title || chrome.texts.untitled);
		Object.assign(tab, { icon: icon ?? null, single: view ?? null, isLoading: true, isReusable, isComing: isReusable });
		tabs.set(id, tab);
		frames.load(id, address);
		const into = desktopById(desktops, desktop)!.layout;
		let next = addTab(into, id, { area, pane, background: isBehind && !split });
		const beside = split && (paneById(into, pane) ?? areaPane(into, area ?? 'main'));
		if (beside)
			next = moveTab(next, id, { kind: 'split', pane: beside.id, side: split });
		changeAll(withLayout(desktops, desktop, next));
		if (isBehind || desktop !== desktops.current)
			announce(fill(chrome.texts.saidOpened, { tab: tab.title }));
		else
			frames.focus(id);
		return id;
	}

	/** A view that is open already, here or in another window, brought forward. Its id, null when it is not open */
	function showView(view: string): string | null {
		const here = [...tabs.values()].find(tab => tab.single === view);
		if (here) {
			show(here.id);
			return here.id;
		}
		const there = windows.elsewhere().find(tab => tab.single === view);
		if (there)
			windows.show(there.id);
		return there?.id ?? null;
	}

	/** A page that no tab may show, in a tab of the browser */
	function openOutside(written: string): void {
		const address = webAddress(written, document.baseURI);
		if (address !== null)
			window.open(address, '_blank', 'noopener');
	}

	/**
	 * Opens what has a place in the application's menu. A page already in a tab of the desktop on the screen is shown there,
	 * unless another is asked for
	 */
	function openScreen({ title, address: written, icon, area, single }: Screen, isBehind: boolean): string | null {
		const address = tabAddress(site, written);
		if (address === null) {
			openOutside(written);
			return null;
		}
		if (single)
			return showView(address) ?? openTab(address, { area, title, icon, background: isBehind, view: address });
		const same = isBehind ? undefined : allTabs(layout()).map(id => tabs.get(id)!).find(tab => addressOf(tab) === address && tab.single === null);
		if (same) {
			show(same.id);
			return same.id;
		}
		const isReusing = !isBehind && options.reuseTabs !== false;
		const front = isReusing ? tabs.get(areaPane(layout(), area ?? 'main')?.shown ?? '') : undefined;
		if (!front?.isReusable)
			return openTab(address, { area, title, icon, background: isBehind, reusable: isReusing });
		// As a link followed in it: a step back returns to the screen it showed, unless that one never arrived
		Object.assign(front, follow(front, address, front.isComing), { title: title || chrome.texts.untitled, icon: icon ?? null, isLoading: true, isComing: true, isToPlace: false, scroll: [0, 0] });
		frames.step(front.id, address, front.position);
		show(front.id);
		return front.id;
	}

	/** Something was done in [tab]: it is no longer the one the next screen of the menu opens in */
	function keep(tab: OpenTab | undefined): void {
		if (!tab?.isReusable)
			return;
		tab.isReusable = false;
		render();
	}

	/** The "+" of a strip. A side area with views of its own offers them */
	function newTab(pane: number | null, area: AreaName, button: HTMLElement | null): void {
		const views = area === 'main' ? [] : allScreens().filter(screen => screen.area === area);
		const open = (): void => {
			openTab(home, { area, pane: paneById(layout(), pane) ? pane : null });
		};
		if (!views.length || !button)
			return open();
		openMenu(element, chrome.texts.actions.newTab, [
			views.map(view => ({ title: view.title, icon: drawIcon(options.icons, view.icon), run: () => void openScreen(view, false) })),
			[{ title: chrome.texts.actions.newTab, icon: 'plus', run: open }],
		], button);
	}

	/** A tab on the screen, with the desktop it is in */
	function show(id: string): void {
		changeAll(showAnywhere(desktops, id));
		frames.focus(id);
	}

	/** Whether the page of a tab may go: yes, unless its unsaved work is wanted */
	async function mayLose(id: string, title: string, text: string, yes: string): Promise<boolean> {
		const tab = tabs.get(id);
		return !tab?.isUnsaved || ask(element, { title: fill(title, { tab: tab.title }), text, yes, no: chrome.texts.cancel });
	}

	async function close(id: string, isByKey: boolean): Promise<boolean> {
		const { closeUnsaved, closeUnsavedText, closeUnsavedYes } = chrome.texts;
		if (!tabs.has(id) || !await mayLose(id, closeUnsaved, closeUnsavedText, closeUnsavedYes) || !tabs.has(id))
			return false;
		const tab = tabs.get(id)!;
		const { desktop, pane } = placeOf(desktops, id)!;
		const isFocused = focusedTab(layout()) === id;
		noteClosed(id);
		take(id);
		announce(fill(chrome.texts.saidClosed, { tab: tab.title }));
		const next = desktop.id === desktops.current ? paneById(layout(), pane.id)?.shown ?? focusedTab(layout()) : null;
		if (next !== null && isByKey)
			chrome.dock.focusTab(next);
		else if (next !== null && isFocused)
			frames.focus(next);
		// A window opened for a tab has no reason to stay without one
		if (windows.isOpened && !tabs.size)
			window.close();
		return true;
	}

	/** What it takes to open a tab again, where it is */
	function noteClosed(id: string): void {
		const { desktop, area, pane } = placeOf(desktops, id)!;
		closed.push({ saved: saveTab(tabs.get(id)!), desktop: desktop.id, area, pane: pane.id });
		closed.splice(0, closed.length - CLOSED_LIMIT);
	}

	/** Takes a tab out of the shell */
	function take(id: string): void {
		const next = removeAnywhere(desktops, id);
		tabs.delete(id);
		frames.remove(id);
		changeAll(next);
	}

	function reopen(): void {
		const last = closed.pop();
		if (!last)
			return;
		const saved = { ...last.saved, id: newId() };
		addSaved(saved);
		// In the desktop it was closed in, or here when that is closed too
		const there = desktopById(desktops, last.desktop);
		const { id, layout: into } = there ?? currentDesktop(desktops);
		changeAll(goToDesktop(withLayout(desktops, id, addTab(into, saved.id, { area: last.area, pane: there && last.pane })), id));
		frames.focus(saved.id);
	}

	function duplicate(id: string): void {
		const saved = { ...saveTab(tabs.get(id)!), id: newId(), single: null };
		addSaved(saved);
		change(addTab(layout(), saved.id, { pane: findTab(layout(), id)!.pane.id }));
		frames.focus(saved.id);
	}

	/** Does [work], which may take a tab's element to another strip, and leaves the keys in the tab or the page they were in */
	function keepingFocus(work: () => void): void {
		const isInStrip = document.activeElement?.getAttribute('role') === 'tab';
		work();
		const tab = focusedTab(layout());
		if (tab === null)
			leaveFocus();
		else if (isInStrip)
			chrome.dock.focusTab(tab);
		else
			frames.focus(tab);
	}

	/** With no tab to have the keys, they are the shell's, and not those of a page that is out of sight */
	function leaveFocus(): void {
		(document.activeElement as HTMLElement | null)?.blur();
	}

	function move(id: string, target: TabTarget): void {
		if (!findTab(layout(), id))
			return;
		if (target.kind === 'desktop')
			return moveToDesktop(id, target.desktop);
		keepingFocus(() => change(moveTab(layout(), id, target)));
		const { texts } = chrome;
		const area = areaNames(texts)[findTab(layout(), id)!.area];
		announce(fill(target.kind !== 'split' ? texts.saidMoved : isBeside(target.side) ? texts.saidSplit : texts.saidSplitRow, { tab: tabs.get(id)!.title, area }));
	}

	/** One place along its strip */
	function moveAlong(id: string, by: -1 | 1): void {
		const { pane } = findTab(layout(), id)!;
		const index = pane.tabs.indexOf(id) + (by === 1 ? 2 : -1);
		if (index >= 0 && index <= pane.tabs.length)
			keepingFocus(() => change(moveTab(layout(), id, { kind: 'strip', pane: pane.id, index })));
	}

	/** The tab's own back and forward. It has moved once the page has arrived: a page may ask to be stayed on */
	function step(id: string, by: -1 | 1): void {
		const tab = tabs.get(id)!;
		const position = stepped(tab, by);
		if (position === null)
			return;
		tab.isReusable = false;
		const address = tab.history[position]!;
		// A form's answer has the form's address: with a fragment, going there would be a move within that answer
		frames.step(id, tab.isAside ? address.replace(/#.*/s, '') : address, position);
	}

	function reload(id: string): void {
		// The answer to a form is not asked for again: the page it was sent from is
		if (tabs.get(id)!.isAside)
			step(id, -1);
		else
			frames.reload(id);
	}

	/* Desktops */

	/** Shows a desktop, the keys in the tab that was worked in there */
	function switchTo(id: number): void {
		changeAll(goToDesktop(desktops, id));
		const tab = focusedTab(layout());
		if (tab === null)
			leaveFocus();
		else
			frames.focus(tab);
	}

	function stepDesktop(by: -1 | 1): void {
		const { list, current } = desktops;
		switchTo(list.at((list.findIndex(each => each.id === current) + by) % list.length)!.id);
	}

	function newDesktop(): void {
		changeAll(addDesktop(desktops));
		openTab(home, {});
	}

	/** A tab taken to another desktop, null for a new one. The desktop on the screen stays there */
	function moveToDesktop(tab: string, id: number | null): void {
		const all = id === null ? goToDesktop(addDesktop(desktops), desktops.current) : desktops;
		const to = id === null ? all.list.at(-1)! : desktopById(all, id);
		if (!to)
			return;
		keepingFocus(() => changeAll(takeToDesktop(all, tab, to.id)));
		announce(fill(chrome.texts.saidMoved, { tab: tabs.get(tab)!.title, area: nameOf(to) }));
	}

	async function rename(id: number): Promise<void> {
		const { nameDesktop, nameDesktopYes, cancel } = chrome.texts;
		const name = await askText(element, { title: nameDesktop, value: desktopById(desktops, id)!.name, most: NAME_LIMIT, yes: nameDesktopYes, no: cancel });
		const desktop = desktopById(desktops, id);
		if (name !== null && desktop && name.trim() !== desktop.name)
			changeAll(renameDesktop(desktops, id, name));
	}

	/** Closes a desktop with its tabs, which can be opened again one by one */
	async function closeDesktop(id: number): Promise<void> {
		const { closeDesktop: title, closeDesktopText, closeDesktopUnsaved, closeDesktopYes, cancel } = chrome.texts;
		const inside = (): string[] => allTabs(desktopById(desktops, id)?.layout ?? emptyLayout());
		const count = inside().length;
		const text = fill(inside().some(tab => tabs.get(tab)!.isUnsaved) ? closeDesktopUnsaved : closeDesktopText, { count: String(count) });
		if (count && !await ask(element, { title: fill(title, { desktop: nameOf(desktopById(desktops, id)!) }), text, yes: closeDesktopYes, no: cancel }))
			return;
		// The only one there is stays: another may have been closed while this was asked
		if (!desktopById(desktops, id) || desktops.list.length === 1)
			return;
		const wasCurrent = desktops.current === id;
		const going = inside();
		going.forEach(noteClosed);
		const next = removeDesktop(desktops, id);
		for (const tab of going) {
			tabs.delete(tab);
			frames.remove(tab);
		}
		changeAll(next);
		if (wasCurrent)
			switchTo(desktops.current);
	}

	/** The next tab that asks to be looked at, after the one worked in and round to it */
	function nextAttention(): string | null {
		const all = everyTab(desktops);
		const now = all.indexOf(focusedTab(layout()) ?? '');
		return [...all.slice(now + 1), ...all.slice(0, Math.max(0, now))].find(id => attentionOf(tabs.get(id)!)) ?? null;
	}

	/** What a page or the application asks for a tab. Told to a screen reader when it is news, and the tab is out of sight */
	function callAttention(tab: OpenTab, asked: Partial<Pick<OpenTab, 'attention' | 'givenAttention'>>): void {
		const before = attentionOf(tab);
		Object.assign(tab, asked);
		if (!before && attentionOf(tab) && tab.hiddenSince !== null)
			announce(fill(chrome.texts.saidAttention, { tab: tab.title }));
	}

	function foldRail(): void {
		isRailFolded = !isRailFolded;
		render();
	}

	async function popOut(id: string): Promise<void> {
		const { popOutUnsaved, popOutUnsavedText, popOutUnsavedYes, popOutBlocked, close: yes } = chrome.texts;
		if (!await mayLose(id, popOutUnsaved, popOutUnsavedText, popOutUnsavedYes) || !tabs.has(id))
			return;
		const tab = tabs.get(id)!;
		const saved: SavedShell = { version: 1, tabs: [saveTab(tab)], desktops: oneDesktop(addTab(emptyLayout(), id)), isRailFolded };
		const { left, top, width, height } = dockElement.getBoundingClientRect();
		const isOpen = windows.open(saved, barAddress(addressOf(tab)), { left: left + 40, top: top + 40, width: Math.max(480, width * 0.7), height: Math.max(360, height * 0.8) });
		if (isOpen)
			take(id);
		else
			await ask(element, { title: popOutBlocked, yes });
	}

	/** The tabs of an opened window back in the main one */
	async function bringBack(): Promise<void> {
		const { popOutUnsaved, popOutUnsavedText, popOutUnsavedYes } = chrome.texts;
		for (const id of tabs.keys())
			if (!await mayLose(id, popOutUnsaved, popOutUnsavedText, popOutUnsavedYes))
				return;
		if (!windows.giveBack(snapshot()))
			await ask(element, { title: chrome.texts.mainGone, yes: chrome.texts.close });
	}

	/* What the pages say */

	window.addEventListener('message', event => {
		const heard = fromPage(event, site.origin, frames.tabOf);
		// Not from a page that has just been left, whose last words arrive when another is there
		if (!heard || !frames.isSpeaking(heard.from, heard.message.page))
			return;
		const { from, message } = heard;
		const tab = tabs.get(from)!;
		switch (message.type) {
			case 'hello':
				// Whatever a page that was here asked for: this one says what it asks for itself
				Object.assign(tab, { isHeard: true, attention: false });
				frames.hear(from);
				break;
			case 'about':
				Object.assign(tab, { title: message.title ?? tab.title, icon: message.icon ?? tab.icon });
				break;
			case 'unsaved':
				tab.isUnsaved = message.isUnsaved;
				tab.isReusable &&= !message.isUnsaved;
				break;
			case 'attention':
				callAttention(tab, { attention: message.attention });
				break;
			case 'commands':
				tab.commands = message.commands;
				break;
			case 'open': {
				const address = tabAddress(site, message.address);
				if (address !== null)
					// Beside the tab that asks, which may be in a desktop out of sight
					openTab(address, { area: message.area ?? 'main', background: message.background, desktop: placeOf(desktops, from)!.desktop.id });
				else
					openOutside(message.address);
				break;
			}
			case 'refresh':
				refresh(null, from).catch(onRefreshError);
				break;
			case 'changed':
				tellChanged(message.names, from);
				break;
			case 'shows':
				Object.assign(tab, { shows: message.names, isOwn: message.isOwn });
				break;
		}
		render();
	}, { signal });

	function onArrive(id: string, arrived: Arrived): void {
		const tab = tabs.get(id);
		if (!tab)
			return;
		if (arrived.isTop) {
			// Not kept as an address of the tab: once the person is signed in, the tab is where it was
			window.location.assign(frames.locationOf(id)!);
			return;
		}
		const { isAgain, missed } = tab;
		if (!arrived.isSameDocument) {
			Object.assign(tab, { isLoading: false, isStale: false, isAgain: false, isComing: false, missed: [], shows: arrived.shows });
			// A page the shell asked for again says nothing new: heard, two such pages would load each other without end
			if (!isAgain)
				tellChanged(arrived.changed, id);
		}
		// A page made with other options than the shell has, or one that says they are stale whatever they are
		if (arrived.refresh !== null && (arrived.refresh === '' || arrived.refresh !== options.version))
			refresh(arrived.refresh || null, id).catch(onRefreshError);
		// Somewhere the person went in it, and not where the shell sent it
		const isGone = arrived.step === null && !arrived.isFirst && (arrived.arrival === 'push' || arrived.arrival === 'traverse');
		if (isGone || arrived.isFormAnswer || arrived.address === null || arrived.isUnsaved)
			tab.isReusable = false;
		Object.assign(tab, whereTo(tab, arrived), { title: arrived.title ?? (arrived.address === null ? tab.title : chrome.texts.untitled) });
		// What it shows changed while it was on its way, and it may have been made before. Nobody has worked in a page
		// that has just arrived: it is asked for again, unless it came with work in it
		if (!arrived.isSameDocument && !isAgain && missed.some(name => arrived.shows.includes(name))) {
			if (tab.isAside || arrived.isUnsaved)
				tab.isStale = true;
			else
				loadAgain(tab);
		}
		// The browser's own back may have moved a tab that is behind another: seen, it is understood
		if (arrived.arrival === 'traverse' && arrived.step === null)
			changeAll(showAnywhere(desktops, id));
		else
			render();
	}

	function whereTo(tab: Tab, arrived: Arrived): Tab {
		if (arrived.address === null || arrived.isFormAnswer)
			return arriveAside(tab);
		if (arrived.step !== null)
			return arriveByStep(tab, arrived.step, arrived.address);
		// A form's answer tidying its own address is still that answer
		if (tab.isAside && arrived.isSameDocument && arrived.arrival === 'replace')
			return tab;
		return arrive(tab, arrived.address, arrived.arrival);
	}

	/** Heard once the page has had its say: a click it has taken for itself is left to it */
	function onLinkClick(event: MouseEvent, view: Window): void {
		if (event.defaultPrevented)
			return;
		// By its tag and not its class: an element of a frame is made by that frame's own classes
		const link = event.composedPath().find(each => (each as Element).localName === 'a' && (each as Element).hasAttribute('href')) as HTMLAnchorElement | SVGAElement | undefined;
		const written = link?.getAttribute('href') ?? '';
		if (!link || !URL.canParse(written, link.baseURI))
			return;
		const from = tabs.get(frames.tabOf(view) ?? '');
		const { tabbydockArea: area, tabbydockSplit: split } = link.dataset;
		const side = SIDE_NAMES.find(name => name === split);
		const isPlaced = AREA_NAMES.includes(area as AreaName) || side !== undefined;
		const route = routeLink({
			// A link in a drawing gives its address as it was written
			href: new URL(written, link.baseURI).href,
			// A link that names a place in the shell asks for a tab there
			target: isPlaced ? '_blank' : link.getAttribute('target') || (link.ownerDocument.querySelector('base[target]') as HTMLBaseElement | null)?.target || '',
			isDownload: link.hasAttribute('download'),
			button: event.button,
			ctrlKey: event.ctrlKey,
			metaKey: event.metaKey,
			shiftKey: event.shiftKey,
			altKey: event.altKey,
			viewPath: from?.single != null ? view.location.pathname : null,
		}, site, isMac);
		if (route.to === 'page')
			return;
		event.preventDefault();
		if (route.to === 'browser') {
			view.open(route.address, '_blank', 'noopener');
			return;
		}
		const place = from && placeOf(desktops, from.id);
		openTab(route.address, {
			area: AREA_NAMES.find(each => each === area),
			split: side,
			background: route.background,
			desktop: place?.desktop.id,
			// Beside the tab it was opened from; from a side area, whose tabs are to stay seen, in the main one
			pane: !isPlaced && place?.area === 'main' ? place.pane.id : null,
		});
	}

	function onKey(event: KeyboardEvent): void {
		if (event.key === 'Escape' && chrome.dock.cancelDrag())
			event.preventDefault();
		if (event.defaultPrevented || event.isComposing || element.querySelector('dialog[open]'))
			return;
		if (chrome.actions.press(event))
			event.preventDefault();
	}

	/* What opens over the shell */

	function openTabMenu(id: string, at: Element | { x: number; y: number } | null = null): void {
		const target = at ?? chrome.dock.tabElement(id);
		if (!target || !tabs.has(id))
			return;
		const item = (name: ActionName): MenuItem[] => {
			const action = chrome.actions.forTab(name, id);
			return action ? [{ title: action.title, icon: action.icon, keys: action.keys, run: action.run }] : [];
		};
		const group = (...names: ActionName[]): MenuItem[] => names.flatMap(item);
		openMenu(element, tabs.get(id)!.title, [
			group('reload', 'duplicate'),
			...(isNarrow ? [] : [group('moveBack', 'moveAhead', 'moveLeft', 'moveRight', 'moveUp', 'moveDown'), group('splitLeft', 'splitRight', 'splitTop', 'splitBottom'), group('popOut', 'bringBack')]),
			group('moveToDesktop'),
			group('closeTab', 'reopenTab'),
		], target);
	}

	function desktopItem(desktop: Desktop, run: () => void): MenuItem {
		const mark = createMark(chrome.texts);
		mark.set(attentionIn(allTabs(desktop.layout)));
		return { title: nameOf(desktop), icon: desktop.id === desktops.current ? 'check' : 'desktops', marks: mark.elements, run };
	}

	/** Where to take a tab: the other desktops, or a new one */
	function openDesktopsFor(tab: string): void {
		const at = chrome.dock.tabElement(tab);
		if (!at)
			return;
		const { actions } = chrome.texts;
		openMenu(element, actions.moveToDesktop, [
			desktops.list.filter(each => each.id !== desktops.current).map(each => desktopItem(each, () => moveToDesktop(tab, each.id))),
			[{ title: actions.newDesktop, icon: 'newDesktop', run: () => moveToDesktop(tab, null) }],
		], at);
	}

	function openColors(id: number, at: HTMLElement): void {
		const { texts } = chrome;
		const now = colorOf(desktopById(desktops, id)!);
		const paint = (color: string | null) => (): void => changeAll(colorDesktop(desktops, id, color));
		openMenu(element, texts.actions.colorDesktop, [
			[{ title: texts.noColor, isChosen: now === null, run: paint(null) }],
			colors().map(each => {
				const swatch = make('span', 'tabbydock-swatch');
				swatch.style.background = each.color;
				return { title: each.name, icon: swatch, isChosen: each.id === now?.id, run: paint(each.id) };
			}),
		], at);
	}

	const desktopItems = (id: number, at: HTMLElement): MenuItem[] => [
		{ title: chrome.texts.actions.renameDesktop, icon: 'rename', run: () => void rename(id) },
		...(colors().length ? [{ title: chrome.texts.actions.colorDesktop, icon: 'color', run: () => openColors(id, at) } as const] : []),
		{ title: chrome.texts.actions.closeDesktop, icon: 'remove', run: () => void closeDesktop(id) },
	];

	function openDesktopMenu(id: number, at: HTMLElement): void {
		openMenu(element, nameOf(desktopById(desktops, id)!), [desktopItems(id, at)], at);
	}

	/** On a narrow screen: every desktop, and what can be done with this one */
	function openDesktops(at: HTMLElement): void {
		openMenu(element, chrome.texts.desktops, [
			desktops.list.map(each => desktopItem(each, () => switchTo(each.id))),
			[{ title: chrome.texts.actions.newDesktop, icon: 'newDesktop', run: newDesktop }],
			desktopItems(desktops.current, at),
		], at);
	}

	function allScreens(): Screen[] {
		const all = [...(options.menu ?? []).flatMap(section => section.items), ...(options.screens ?? [])];
		return all.filter((screen, index) => all.findIndex(each => each.address === screen.address) === index);
	}

	function showPalette(typed = ''): void {
		const { texts, actions } = chrome;
		const draw = (name: string | null | undefined): Element | null => drawIcon(options.icons, name);
		const focused = tabs.get(focusedTab(layout()) ?? '');
		const item = (tab: FarTab, run: () => void): PaletteItem => ({ title: tab.title, icon: draw(tab.icon), run });
		/** Where a tab is: the desktop too, when that is another */
		const detailOf = (tab: OpenTab): string => {
			const { desktop } = placeOf(desktops, tab.id)!;
			const { pathname } = new URL(addressOf(tab), site.origin);
			return desktop.id === desktops.current ? pathname : nameOf(desktop) + ': ' + pathname;
		};
		void layoutNames().then(names => {
			const groups: PaletteGroup[] = [
				{
					title: texts.groupPage, atFirst: 6, items: (focused?.commands ?? []).map(({ id, title, icon, keywords }) => ({
						title, keywords, icon: draw(icon), run: () => frames.tell(focused!.id, { type: 'run', command: id }),
					})),
				},
				{
					title: texts.groupTabs, atFirst: 8, items: [
						...[...tabs.values()].filter(tab => tab !== focused).map(tab => ({ ...item(tab, () => show(tab.id)), detail: detailOf(tab) })),
						...windows.elsewhere().map(tab => item(tab, () => windows.show(tab.id))),
					],
				},
				{ title: texts.desktops, atFirst: 4, items: desktops.list.filter(each => each.id !== desktops.current).map(each => ({ title: nameOf(each), run: () => switchTo(each.id) })) },
				{
					title: texts.groupScreens, atFirst: 8, items: allScreens().map(screen => ({
						title: screen.title, keywords: screen.keywords, icon: draw(screen.icon), run: isBehind => void openScreen(screen, isBehind),
					})),
				},
				{
					title: texts.groupCommands, atFirst: 6, items: (options.commands ?? []).map(command => ({
						title: command.title, keywords: command.keywords, icon: draw(command.icon), keys: actions.keysOfShortcut(command.shortcut), run: () => command.run(),
					})),
				},
				{ title: texts.groupLayouts, atFirst: 4, items: names.map(name => ({ title: name, run: isBehind => void openLayout(name, { newDesktop: isBehind }).catch(onError) })) },
				{ title: texts.groupWindow, atFirst: 0, items: actions.available().filter(action => action.name !== 'palette').map(({ title, keys, run }) => ({ title, keys, run })) },
			];
			palette = openPalette({ root: element, texts, groups, search: options.search ? search : null, onError, typed, onClose: () => palette = null });
		});
	}

	async function search(query: string, stop: AbortSignal): Promise<PaletteItem[]> {
		let found: SearchResult[];
		if (typeof options.search === 'function')
			found = await options.search(query, stop);
		else {
			const response = await fetch(options.search + encodeURIComponent(query), { signal: stop, headers: { Accept: 'application/json' } });
			if (!response.ok)
				throw new Error('Tabbydock: the search answered ' + response.status + '.');
			found = await response.json() as SearchResult[];
		}
		return found.map(({ title, detail, icon, address, area, run }) => ({
			title, detail, icon: drawIcon(options.icons, icon),
			run: isBehind => address === undefined ? run?.() : void openScreen({ title, address, icon, area }, isBehind),
		}));
	}

	function showShortcuts(): void {
		const { texts, actions } = chrome;
		openShortcuts(element, texts, [
			{ title: texts.groupWindow, rows: actions.all().flatMap(({ title, keys }) => keys ? [{ title, keys: [keys] }] : []) },
			{ title: texts.groupCommands, rows: (options.commands ?? []).flatMap(({ title, shortcut }) => shortcut ? [{ title, keys: [actions.keysOfShortcut(shortcut)!] }] : []) },
			{
				title: texts.tabs, rows: [
					{ title: texts.keyAlongTabs, keys: [['←'], ['→'], ['Home'], ['End']] },
					{ title: texts.keyCloseFocused, keys: [['Delete']] },
					{ title: texts.keyResize, keys: [['←'], ['→'], ['↑'], ['↓']] },
				],
			},
		]);
	}

	/* Saved layouts */

	async function layoutNames(): Promise<string[]> {
		if (!storage || windows.isOpened)
			return [];
		try {
			return await storage.list();
		}
		catch (error) {
			onError(error);
			return [];
		}
	}

	async function saveLayout(name: string): Promise<void> {
		if (!storage)
			throw new Error('Tabbydock: no storage was given to keep layouts in.');
		const saved: SavedLayout = {
			version: 1,
			// What is asked for now is not news when it is opened another day
			tabs: allTabs(layout()).map(id => ({ ...saveTab(tabs.get(id)!), attention: false })),
			layout: layout(),
		};
		await storage.write(name, saved);
		announce(fill(chrome.texts.saidSaved, { name }));
	}

	/** In place of the tabs of the desktop on the screen, or in a new one. A view that is open in another comes to it: it is open only once */
	async function openLayout(name: string, { newDesktop: isApart = false }: OpenLayoutOptions = {}): Promise<boolean> {
		const saved = readSaved(await storage?.read(name), site);
		if (!saved?.tabs.length)
			return false;
		const target = desktops.current;
		const own = new Set(isApart ? [] : allTabs(layout()));
		const merged = mergeSaved(saved, [...tabs.values()].filter(tab => own.has(tab.id) || tab.single !== null).map(tab => ({ id: tab.id, address: addressOf(tab), single: tab.single })), newId);
		const leave = merged.leave.filter(id => own.has(id));
		const { closeUnsaved, closeUnsavedText, closeUnsavedYes } = chrome.texts;
		for (const id of leave)
			if (!await mayLose(id, closeUnsaved, closeUnsavedText, closeUnsavedYes))
				return false;
		for (const id of leave) {
			tabs.delete(id);
			frames.remove(id);
		}
		merged.make.forEach(addSaved);
		const taken = allTabs(merged.layout).filter(id => !own.has(id)).reduce(removeAnywhere, desktops);
		changeAll(isApart ? addDesktop(taken, name, merged.layout) : goToDesktop(withLayout(taken, target, merged.layout), target));
		return true;
	}

	function showLayouts(): void {
		openLayouts(element, chrome.texts, {
			list: async () => storage!.list(),
			save: saveLayout,
			open: name => void openLayout(name).catch(onError),
			openApart: name => void openLayout(name, { newDesktop: true }).catch(onError),
			remove: async name => void await storage!.remove(name),
			onError,
		}, (text, name) => fill(text, { name }));
	}

	/* Other options while the shell is open */

	/**
	 * Takes [changed], and draws what is around the pages again. The pages stay as they are, unless what they were made
	 * with is another: those of [fresh], which came after it changed, are not loaded again.
	 */
	function apply(changed: ChangeableOptions, fresh: ReadonlySet<string> = new Set()): void {
		const arePagesOld = changed.pagesVersion !== undefined && options.pagesVersion !== undefined && changed.pagesVersion !== options.pagesVersion;
		const typed = palette?.typed() ?? null;
		const active = document.activeElement;
		const isInStrip = active?.getAttribute('role') === 'tab';
		const railAddress = chrome.rail?.element.contains(active) ? active!.getAttribute('href') ?? '' : null;

		Object.assign(options, changed);
		palette?.close();
		chrome.dock.destroy();
		drawer?.close();
		chrome.rail?.element.remove();
		chrome.bar.element.remove();
		chrome = createChrome();
		if (arePagesOld)
			reloadPages(fresh);
		render();

		// The keys stay where they were: in a page they never left, and what was drawn again is found again
		const tab = focusedTab(layout());
		if (isInStrip && tab !== null)
			chrome.dock.focusTab(tab);
		else if (railAddress !== null) {
			const items = [...chrome.rail?.element.querySelectorAll<HTMLElement>('.tabbydock-rail-item, .tabbydock-rail-search') ?? []];
			(items.find(item => item.getAttribute('href') === railAddress) ?? items[0])?.focus();
		}
		if (typed !== null)
			showPalette(typed);
	}

	/**
	 * Loads again the pages nothing is lost with, as a tab that sleeps: those on screen now, the others when they are
	 * shown. A view is loaded now wherever it is, since it never sleeps.
	 */
	function reloadPages(fresh: ReadonlySet<string>): void {
		for (const tab of tabs.values()) {
			if (fresh.has(tab.id) || !frames.has(tab.id) || !tab.isHeard || tab.isUnsaved || tab.isLoading || tab.isAside || frames.isTouched(tab.id))
				continue;
			if (tab.hiddenSince !== null && tab.single === null)
				unload(tab);
			else
				frames.reload(tab.id);
		}
	}

	/* What the pages show, and what has changed */

	/**
	 * What the application keeps under [names] has changed: every page that shows one of them is out of date, but for
	 * that of [asker], which said so and was made after. [isTold]: another shell of the session said so, which is then
	 * not told back.
	 */
	function tellChanged(names: string[], asker: string | null, isTold = false): void {
		if (!names.length)
			return;
		for (const tab of tabs.values()) {
			if (tab.id === asker || !frames.has(tab.id))
				continue;
			const shown = names.filter(name => tab.shows.includes(name));
			if (tab.isLoading)
				tab.missed = [...new Set([...tab.missed, ...names])];
			else if (shown.length)
				outdate(tab, shown);
		}
		if (!isTold)
			windows.changed(names);
		listeners.changed.forEach(listener => listener(names));
		render();
	}

	/**
	 * A page that shows what has changed. One that sees to it itself is told. Another is loaded again as a tab that
	 * sleeps is, now if it is on screen or a view, when it is shown if not. One with work in it is left, and marked.
	 */
	function outdate(tab: OpenTab, names: string[]): void {
		if (tab.isOwn)
			frames.tell(tab.id, { type: 'changed', names });
		else if (!tab.isHeard || tab.isUnsaved || tab.isAside || frames.isTouched(tab.id))
			tab.isStale = true;
		else
			loadAgain(tab);
	}

	/** As a tab that sleeps: now if it is on screen or a view, when it is shown if not */
	function loadAgain(tab: OpenTab): void {
		tab.isAgain = true;
		if (tab.hiddenSince !== null && tab.single === null)
			unload(tab);
		else
			frames.reload(tab.id);
	}

	/** The asking that is under way, null with none */
	let refreshing: Promise<void> | null = null;
	/** What was asked for meanwhile: once more whatever comes (null), or a version, if what comes is not of it */
	let wantedNext: { version: string | null } | null = null;
	/** The tabs whose pages asked: they were made after what they speak of changed */
	const askers = new Set<string>();

	/**
	 * Asks the application for its options again and takes them. Asked for while it asks, it asks once more after, and
	 * not once for each: a page cannot make the shell ask without end. [version]: the one a page says it was made
	 * with; [asker]: that page's tab; [isTold]: another shell of the session said so, which is then not told back.
	 */
	function refresh(version: string | null = null, asker: string | null = null, isTold = false): Promise<void> {
		if (options.refresh === undefined)
			return Promise.reject(new Error('Tabbydock: fresh options were asked for, and the shell was given no `refresh` to ask them of.'));
		if (asker !== null)
			askers.add(asker);
		if (refreshing) {
			if (wantedNext === null || wantedNext.version !== null)
				wantedNext = { version };
			return refreshing;
		}
		const takeNext = (): { version: string | null } | null => {
			const next = wantedNext;
			wantedNext = null;
			return next;
		};
		refreshing = (async () => {
			let wanted = version;
			for (;;) {
				const { options: fresh, refused } = readFresh(typeof options.refresh === 'function' ? await options.refresh() : await askOptions(options.refresh!));
				if (signal.aborted)
					return;
				if (refused !== null)
					onError(new Error('Tabbydock: left out of the fresh options, ' + refused + '.'));
				apply(fresh, askers);
				askers.clear();
				const next = takeNext();
				// A version that was asked for and did not come is not asked for twice: the application has no such one
				if (next === null || (next.version !== null && (next.version === options.version || next.version === wanted)))
					break;
				wanted = next.version;
			}
			if (!isTold)
				windows.refreshed(options.version ?? null);
		})().finally(() => {
			refreshing = null;
			wantedNext = null;
			askers.clear();
		});
		return refreshing;
	}

	async function askOptions(address: string): Promise<unknown> {
		const response = await fetch(address, { signal, cache: 'no-store', headers: { Accept: 'application/json' } });
		if (!response.ok)
			throw new Error('Tabbydock: the fresh options answered ' + response.status + '.');
		return response.json();
	}

	/** The shell stays as it was; one that is gone had nothing to take them */
	function onRefreshError(error: unknown): void {
		if (!signal.aborted)
			onError(error);
	}

	/* The start */

	window.addEventListener('click', event => onLinkClick(event, window), { signal });
	window.addEventListener('auxclick', event => onLinkClick(event, window), { signal });
	window.addEventListener('keydown', onKey, { signal });
	// Written by hand, or by a link to the shell with another page after its #
	if (ownPage !== null)
		window.addEventListener('hashchange', () => isStarted && showAsked(true), { signal });
	const sizes = new ResizeObserver(() => {
		const isNow = element.clientWidth < (options.narrowBelow ?? 720);
		if (isNow === isNarrow)
			return;
		isNarrow = isNow;
		element.classList.toggle('is-narrow', isNarrow);
		drawer?.close();
		render();
	});
	isNarrow = element.clientWidth < (options.narrowBelow ?? 720);
	element.classList.toggle('is-narrow', isNarrow);
	element.classList.add('is-starting');
	render();
	sizes.observe(element);
	void start();

	return {
		open(address, { single = false, ...place } = {}) {
			const allowed = tabAddress(site, address);
			if (allowed === null)
				return null;
			return (single ? showView(allowed) : null) ?? openTab(allowed, { ...place, view: single ? allowed : undefined });
		},
		close: id => close(id, false),
		run: name => chrome.actions.run(name),
		setBadge(id, text) {
			const tab = tabs.get(id);
			if (tab) {
				tab.badge = text;
				render();
			}
		},
		setAttention(id, asked) {
			const attention = asked === 0 ? false : asked;
			if (!isAttention(attention))
				throw new Error('Tabbydock: what a tab asks for is true, false or how many things there are.');
			const tab = tabs.get(id);
			if (tab) {
				callAttention(tab, { givenAttention: attention });
				render();
			}
		},
		showDesktop: switchTo,
		announce,
		update(changed) {
			const { options: fresh, refused } = readFresh(changed);
			if (refused !== null)
				throw new Error('Tabbydock: these cannot be changed while the shell is open, ' + refused + '.');
			apply(fresh);
		},
		refresh: () => refresh(),
		changed(names) {
			if (!isNames(names))
				throw new Error('Tabbydock: what has changed is said as a list of names with no spaces in them, fifty at most.');
			tellChanged(names, null);
		},
		saveLayout,
		openLayout,
		get state() {
			return state();
		},
		brand, foot, status,
		on(event: 'change' | 'error' | 'changed', listener: (value: never) => void) {
			const all = listeners[event] as Set<typeof listener>;
			all.add(listener);
			return () => all.delete(listener);
		},
		destroy() {
			listening.abort();
			clearTimeout(sleepTimer);
			clearTimeout(rememberTimer);
			sizes.disconnect();
			windows.destroy();
			chrome.dock.destroy();
			frames.destroy();
			element.replaceChildren();
			wearColor(null);
			element.classList.remove('tabbydock', 'is-narrow', 'is-opened', 'is-starting');
		},
	};
}

/** Whether no other window of [name] is open. From then on this one is: it holds a lock of that name while it is there */
async function isOnlyWindow(name: string, signal: AbortSignal): Promise<boolean> {
	// A page served without HTTPS has no locks
	if (!('locks' in navigator))
		return true;
	const { held = [] } = await navigator.locks.query();
	navigator.locks.request(name, { mode: 'shared' }, () => new Promise<void>(release => signal.addEventListener('abort', () => release())));
	return !held.some(lock => lock.name === name);
}
