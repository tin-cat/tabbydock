/**
 * The frames, one for each tab, and what is read from them: where each one is, its title, the clicks on its links.
 *
 * A frame is NEVER moved in the document: one that is taken out and put elsewhere loads its page again, losing what
 * was typed in it. They all stay in one layer over the shell, and each is placed over the part of the shell it
 * belongs to.
 */
import { tabAddress, type Site } from './addresses.ts';
import { make, panelElementId, tabElementId } from './elements.ts';
import { namesOf, PAGE_KEY, toPage, type ShellMessage } from './protocol.ts';
import type { Arrival } from './tabs.ts';

/** What a frame shows once it has arrived somewhere */
export interface Arrived {
	/** Where it is, null for a page out of the application */
	address: string | null;
	/** The page's title, null when it cannot be read or has none */
	title: string | null;
	arrival: Arrival;
	/** The position of the tab's own list this is the arrival at, null when the frame went there by itself */
	step: number | null;
	/** The answer to a form, given at once and not through a redirect */
	isFormAnswer: boolean;
	/** A move within the page (a fragment, a pushed state), the page still there */
	isSameDocument: boolean;
	/** The frame's first page */
	isFirst: boolean;
	/** The page asks, with `<meta name="tabbydock-top">`, for the whole browser window: a login page does */
	isTop: boolean;
	/**
	 * The page says, with `<meta name="tabbydock-refresh">`, which version of the shell's options it was made with: the
	 * mark's `content`, empty for a page that only says they are stale. Null with no mark
	 */
	refresh: string | null;
	/** What the page says has changed, with `<meta name="tabbydock-changed">`: names of the application's */
	changed: string[];
	/** What the page shows, with `<meta name="tabbydock-shows">`, by the same names */
	shows: string[];
	/** It has unsaved work as it arrives: a form marked so from the start, which came back with an error */
	isUnsaved: boolean;
}

export interface FrameEvents {
	onArrive(tab: string, arrived: Arrived): void;
	/** The page is gone and the next one is on its way */
	onLeave(tab: string): void;
	/** The keys are now in the frame */
	onFocus(tab: string): void;
	onClick(event: MouseEvent, view: Window): void;
	/** Something was pressed, typed or chosen in the page */
	onTouch(tab: string): void;
	onKey(event: KeyboardEvent): void;
}

export interface Frames {
	/** Makes the frame of [tab] and loads [address] in it, scrolled as [scroll] says; nothing when it has one */
	load(tab: string, address: string, scroll?: [number, number]): void;
	has(tab: string): boolean;
	/** Loads [address] as the position [step] of the tab's list, adding nothing to the browser's own */
	step(tab: string, address: string, step: number): void;
	reload(tab: string): void;
	remove(tab: string): void;
	/** Puts the frame of [tab] over [slot], seen or not. One not seen keeps its size, so its page is laid out as it will be */
	place(tab: string, slot: HTMLElement, isShown: boolean): void;
	/** Out of sight, for a tab with no place on the screen */
	hide(tab: string): void;
	/** Whether something was typed or chosen in the page of [tab] since it loaded */
	isTouched(tab: string): boolean;
	/** How far the page of [tab] is scrolled; null when it cannot be read */
	scrollOf(tab: string): [number, number] | null;
	/** The tab a window belongs to, null for any other window */
	tabOf(source: MessageEventSource): string | null;
	/** Whether the document now in [tab] is the one that speaks as [page], and not one that was there before */
	isSpeaking(tab: string, page: string): boolean;
	/** Listens to the page of [tab], from now and not only once it has loaded */
	hear(tab: string): void;
	tell(tab: string, message: ShellMessage): void;
	/** Where the page of [tab] is, whether a tab may show it or not; null for another site's */
	locationOf(tab: string): string | null;
	/** The keys go to the page of [tab] */
	focus(tab: string): void;
	destroy(): void;
}

interface Framed {
	panel: HTMLElement;
	frame: HTMLIFrameElement;
	hasArrived: boolean;
	/** The document already listened to */
	heard: Document | null;
	/** A step asked for and not arrived at yet */
	pending: { url: string; step: number } | null;
	/** Whether the page on its way was asked for by sending a form */
	isFormSent: boolean;
	isTouched: boolean;
	/** Where the page is to be scrolled once it has loaded */
	scroll: [number, number] | null;
	/** What has the keys while they wait for a page that is not there yet; undefined when none are waiting */
	keysAt: Element | null | undefined;
}

export function createFrames(layer: HTMLElement, site: Site, events: FrameEvents): Frames {
	const all = new Map<string, Framed>();
	const listening = new AbortController();
	keepFocus(window, listening.signal);

	function load(tab: string, address: string, scroll: [number, number] | null = null): void {
		if (all.has(tab))
			return;
		const panel = make('div', 'tabbydock-panel is-hidden', { id: panelElementId(tab), role: 'tabpanel', 'aria-labelledby': tabElementId(tab) });
		const frame = make('iframe', 'tabbydock-frame', { allow: 'fullscreen', src: address });
		const framed: Framed = { panel, frame, hasArrived: false, heard: null, pending: null, isFormSent: false, isTouched: false, scroll, keysAt: undefined };
		all.set(tab, framed);
		frame.addEventListener('load', () => onLoad(tab, framed));
		panel.append(frame);
		layer.append(panel);
	}

	function onLoad(tab: string, framed: Framed): void {
		const isFirst = !framed.hasArrived;
		framed.hasArrived = true;
		const { pending, isFormSent } = framed;
		framed.pending = null;
		framed.isFormSent = false;

		const view = framed.frame.contentWindow;
		const page = framed.frame.contentDocument;
		if (!view || !page) {
			// A page of another site, or one the browser refused to frame: nothing of it can be read
			events.onArrive(tab, { address: null, title: null, arrival: 'push', step: null, isFormAnswer: false, isSameDocument: false, isFirst, isTop: false, refresh: null, changed: [], shows: [], isUnsaved: false });
			return;
		}

		const [entry] = view.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
		const arrival = isFirst ? 'replace' : view.navigation.activation?.navigationType ?? 'push';
		events.onArrive(tab, {
			address: tabAddress(site, view.location.href),
			title: page.title.trim() || null,
			arrival,
			step: pending?.step ?? null,
			// A form answered by a redirect ends in a page of its own, reached by GET
			isFormAnswer: isFormSent && arrival !== 'traverse' && entry?.redirectCount === 0,
			isSameDocument: false,
			isFirst,
			isTop: page.querySelector('meta[name="tabbydock-top"]') !== null,
			refresh: page.querySelector<HTMLMetaElement>('meta[name="tabbydock-refresh"]')?.content.trim() ?? null,
			changed: namesOf(page.querySelector<HTMLMetaElement>('meta[name="tabbydock-changed"]')?.content),
			shows: namesOf(page.querySelector<HTMLMetaElement>('meta[name="tabbydock-shows"]')?.content),
			isUnsaved: page.querySelector('form[data-tabbydock-unsaved="now"]') !== null,
		});
		listen(tab, framed, view, page);
		if (framed.scroll) {
			const [left, top] = framed.scroll;
			framed.scroll = null;
			view.scrollTo({ left, top, behavior: 'instant' });
		}
	}

	/** Heard until the page goes: its window takes its listeners with it */
	function listen(tab: string, framed: Framed, view: Window, page: Document): void {
		if (framed.heard === page)
			return;
		framed.heard = page;
		framed.isTouched = false;
		for (const type of ['input', 'change'])
			view.addEventListener(type, () => framed.isTouched = true, true);
		for (const type of ['pointerdown', 'input', 'change'])
			view.addEventListener(type, () => events.onTouch(tab), true);
		view.addEventListener('keydown', event => events.onKey(event));
		view.addEventListener('pagehide', () => {
			if (all.has(tab))
				events.onLeave(tab);
		});
		view.addEventListener('focus', () => {
			if (!isHidden(framed))
				events.onFocus(tab);
		});
		keepFocus(view);
		takeKeys(framed);
		view.addEventListener('click', event => events.onClick(event, view));
		view.addEventListener('auxclick', event => events.onClick(event, view));

		view.navigation.addEventListener('navigate', event => {
			// Somewhere else than the step asked for: that step was given up
			if (framed.pending && event.destination.url !== framed.pending.url)
				framed.pending = null;
			if (!event.destination.sameDocument && event.downloadRequest === null)
				framed.isFormSent = event.formData !== null;
		});
		view.navigation.addEventListener('currententrychange', event => {
			if (event.navigationType === null)
				return;
			const step = framed.pending?.step ?? null;
			framed.pending = null;
			events.onArrive(tab, {
				address: tabAddress(site, view.location.href),
				title: page.title.trim() || null,
				arrival: event.navigationType,
				step,
				isFormAnswer: false,
				isSameDocument: true,
				isFirst: false,
				isTop: false,
				refresh: null,
				changed: [],
				shows: [],
				isUnsaved: false,
			});
		});
	}

	/**
	 * A script may focus an element of its page while its tab is behind another, as many pages do when they load, and
	 * no way of hiding a frame stops it in every browser. The keys of someone typing in [view] would go to a page they
	 * do not see: they are given back to the element that had them. By the time the microtask runs, the script that
	 * took them has finished, so where they went is known.
	 */
	function keepFocus(view: Window, signal?: AbortSignal): void {
		let last: HTMLElement | null = null;
		view.addEventListener('focusin', () => last = null, { signal });
		view.addEventListener('focusout', event => last = event.target as HTMLElement, { signal });
		view.addEventListener('blur', () => queueMicrotask(() => {
			// Asked of the page and not of the frame's element: a frame out of sight may hold the keys without being the
			// shell's active element
			if (![...all.values()].some(framed => isHidden(framed) && framed.frame.contentDocument?.hasFocus()))
				return;
			if (last?.isConnected)
				last.focus({ preventScroll: true });
			else
				view.focus();
		}), { signal });
	}

	function step(tab: string, address: string, position: number): void {
		const framed = all.get(tab);
		if (!framed?.frame.contentWindow)
			return;
		const url = new URL(address, site.origin).href;
		framed.pending = { url, step: position };
		framed.frame.contentWindow.location.replace(url);
	}

	function reload(tab: string): void {
		all.get(tab)?.frame.contentWindow?.location.reload();
	}

	function tell(tab: string, message: ShellMessage): void {
		const framed = all.get(tab);
		if (framed?.heard)
			toPage(framed.frame.contentWindow!, site.origin, message);
	}

	/** The shell of the tab's page, null when it is another site's and nothing of it can be read */
	function viewOf(tab: string): Window | null {
		const frame = all.get(tab)?.frame;
		return frame?.contentDocument ? frame.contentWindow : null;
	}

	function remove(tab: string): void {
		const framed = all.get(tab);
		all.delete(tab);
		framed?.panel.remove();
	}

	function isHidden(framed: Framed): boolean {
		return framed.panel.classList.contains('is-hidden');
	}

	function place(tab: string, slot: HTMLElement, isShown: boolean): void {
		const panel = all.get(tab)?.panel;
		if (!panel)
			return;
		const origin = layer.getBoundingClientRect();
		const box = slot.getBoundingClientRect();
		panel.style.left = box.left - origin.left + 'px';
		panel.style.top = box.top - origin.top + 'px';
		panel.style.width = box.width + 'px';
		panel.style.height = box.height + 'px';
		setShown(tab, isShown);
	}

	function setShown(tab: string, isShown: boolean): void {
		const framed = all.get(tab);
		if (!framed || isHidden(framed) !== isShown)
			return;
		framed.panel.classList.toggle('is-hidden', !isShown);
		tell(tab, { type: isShown ? 'shown' : 'hidden' });
	}

	/**
	 * A page that is not there yet is not listened to, and would take the shell's keys with it: until it is, they stay
	 * with its tab, where the shell hears them.
	 */
	function focus(tab: string): void {
		const framed = all.get(tab);
		if (!framed)
			return;
		if (framed.heard !== null && framed.heard === framed.frame.contentDocument) {
			framed.frame.focus();
			return;
		}
		document.getElementById(tabElementId(tab))?.focus({ preventScroll: true });
		framed.keysAt = document.activeElement;
	}

	/** The page is there: it takes the keys that waited for it, unless they were given to something else meanwhile */
	function takeKeys(framed: Framed): void {
		const { keysAt } = framed;
		framed.keysAt = undefined;
		if (keysAt !== undefined && document.activeElement === keysAt && !isHidden(framed))
			framed.frame.focus();
	}

	function destroy(): void {
		listening.abort();
		for (const tab of all.keys())
			remove(tab);
	}

	return {
		load, step, reload, remove, place, tell, focus, destroy,
		has: tab => all.has(tab),
		hide: tab => setShown(tab, false),
		isTouched: tab => all.get(tab)?.isTouched ?? false,
		scrollOf(tab) {
			const view = viewOf(tab);
			return view && [view.scrollX, view.scrollY];
		},
		tabOf: source => [...all].find(([, framed]) => framed.frame.contentWindow === source)?.[0] ?? null,
		isSpeaking: (tab, page) => (viewOf(tab) as Record<symbol, unknown> | null)?.[PAGE_KEY] === page,
		hear(tab) {
			const view = viewOf(tab);
			if (view) {
				const framed = all.get(tab)!;
				listen(tab, framed, view, framed.frame.contentDocument!);
				toPage(view, site.origin, { type: 'welcome', isShown: !isHidden(framed) });
			}
		},
		locationOf: tab => viewOf(tab)?.location.href ?? null,
	};
}
