/**
 * The script a page includes to talk with the shell its tab is in. In a page that is in no shell it does nothing,
 * so an application puts it in all of them. It goes in the page's head: it speaks as soon as it runs.
 *
 * In the page's HTML, with no script of the page's own:
 * - `<meta name="tabbydock-icon" content="users">`: the tab's icon.
 * - `<form data-tabbydock-unsaved>`: once changed, the tab has unsaved work until the form is sent or reset. With the
 *   value `now`, it has from the start: a form that came back with an error.
 * - `<meta name="tabbydock-attention" content="3">`: its tab asks to be looked at, for as many things; with nothing in
 *   `content`, with a mark alone.
 * - `<meta name="tabbydock-refresh" content="7">`: the version of the shell's options the page was made with. A shell
 *   that has another asks the application for them again; with nothing in `content`, it always does. The shell reads
 *   this mark itself, so it works in a page without this script too.
 * - `<meta name="tabbydock-shows" content="orders">`: what the page shows, by names of the application's. When a page
 *   says one of them has changed, this one is loaded again, if nothing is lost with it.
 * - `<meta name="tabbydock-changed" content="orders order:1042">`: what has changed, in the page that follows the
 *   change. The shell reads these two marks itself, so they work in a page without this script too.
 * - `<button data-tabbydock-command="Archive">`: offered in the palette, where choosing it presses it. With
 *   `data-tabbydock-icon` and `data-tabbydock-keywords` if wanted.
 */
import type { Attention } from './attention.ts';
import type { AreaName } from './layout.ts';
import { fromShell, namesOf, PAGE_KEY, toShell, type PageCommand, type PageMessage } from './protocol.ts';

export interface OfferedCommand {
	title: string;
	icon?: string;
	/** Other words it is found by */
	keywords?: string;
	run(): void;
}

// What is left of a message without the name of the page
type Said = PageMessage extends infer Each ? Each extends { page: string } ? Omit<Each, 'page'> : never : never;

const origin = window.location.origin;
const page = Array.from(crypto.getRandomValues(new Uint32Array(2)), part => part.toString(36)).join('');
const isFramed = window.parent !== window;
const say = (message: Said): void => {
	if (isFramed)
		toShell(window.parent, origin, { ...message, page } as PageMessage);
};

let isWelcome = false;
let isShown = true;
let isUnsaved = false;
let attention: Attention = false;
/** What the page's HTML last asked for, null with no mark */
let marked: string | null = null;
let offered: OfferedCommand[] = [];
let runnable = new Map<string, () => void>();
const listeners = { shown: new Set<() => void>(), hidden: new Set<() => void>(), changed: new Set<(names: string[]) => void>() };
/** What was last said of what the page shows: at first, nothing, and that it is loaded again */
let shown = JSON.stringify([[], false]);

/** Whether the page is in a tab of a shell; known a moment after it loads */
export const isInShell = (): boolean => isWelcome;
/** Whether its tab is on screen; true in a page that is in no shell */
export const isOnScreen = (): boolean => isShown;

/** The page has work that would be lost with it, or has it no longer. Its tab then asks before closing and never sleeps */
export function setUnsaved(value: boolean): void {
	if (value === isUnsaved)
		return;
	isUnsaved = value;
	say({ type: 'unsaved', isUnsaved });
}

/**
 * The page asks to be looked at, wherever its tab is: with `true`, or with how many things wait there. `false`, or 0,
 * when they do not any more. The page says when: having been seen does not end it.
 */
export function setAttention(value: Attention): void {
	const next = typeof value === 'number' ? value >= 1 && Math.floor(value) : value;
	if (next === attention)
		return;
	attention = next;
	say({ type: 'attention', attention });
}

/** What the palette offers while the page's tab is the one worked in, besides what its HTML marks */
export function setCommands(commands: OfferedCommand[]): void {
	offered = commands;
	sayCommands();
}

/** Opens an address in another tab of the shell, or in one of the browser when there is no shell */
export function open(address: string, { area = null, background = false }: { area?: AreaName | null; background?: boolean } = {}): void {
	const url = new URL(address, document.baseURI).href;
	if (isWelcome)
		say({ type: 'open', address: url, area, background });
	else
		window.open(url, '_blank', 'noopener');
}

/**
 * Says that what the shell was made with (its menu, its words) is no longer current: the shell asks the application
 * for it again. For a page that changes such a thing without being loaded again; one that is loaded says it with
 * its `tabbydock-refresh` mark.
 */
export function refreshShell(): void {
	say({ type: 'refresh' });
}

/**
 * Says that something the application keeps has changed, by names of its own such as `orders` or `order:1042`: the
 * pages that show it, in the other tabs, are then out of date. For a page that changes it without being loaded again;
 * one that is loaded after the change says it with its `tabbydock-changed` mark.
 */
export function changed(...names: string[]): void {
	say({ type: 'changed', names: namesOf(names.join(' ')) });
}

/**
 * Calls [listener] each time the page's tab comes on screen, or leaves it. With `changed`, each time something the
 * page shows has changed, with the names of what did: the page then sees to it itself and is not loaded again.
 * Gives back what stops it.
 */
export function on(event: 'shown' | 'hidden', listener: () => void): () => void;
export function on(event: 'changed', listener: (names: string[]) => void): () => void;
export function on(event: 'shown' | 'hidden' | 'changed', listener: (names: string[]) => void): () => void {
	const all = listeners[event] as Set<typeof listener>;
	all.add(listener);
	sayShows();
	return () => {
		all.delete(listener);
		sayShows();
	};
}

/** What the page shows, and whether it sees to its changes itself: said when either is another */
function sayShows(): void {
	const names = namesOf(document.querySelector<HTMLMetaElement>('meta[name="tabbydock-shows"]')?.content);
	const isOwn = listeners.changed.size > 0;
	const now = JSON.stringify([names, isOwn]);
	if (now === shown)
		return;
	shown = now;
	say({ type: 'shows', names, isOwn });
}

function sayCommands(): void {
	const marked = [...document.querySelectorAll<HTMLElement>('[data-tabbydock-command]')]
		.filter(element => !element.matches(':disabled'))
		.map((element): OfferedCommand => ({
			title: element.dataset.tabbydockCommand || element.textContent.trim(),
			icon: element.dataset.tabbydockIcon,
			keywords: element.dataset.tabbydockKeywords,
			run: () => element.click(),
		}));
	runnable = new Map();
	say({
		type: 'commands',
		commands: [...marked, ...offered].map((command, index): PageCommand => {
			runnable.set(String(index), () => command.run());
			return { id: String(index), title: command.title, icon: command.icon ?? null, keywords: command.keywords ?? '' };
		}),
	});
}

function sayHead(): void {
	const icon = document.querySelector<HTMLMetaElement>('meta[name="tabbydock-icon"]');
	say({ type: 'about', title: document.title.trim().slice(0, 300) || null, icon: icon?.content || null });
	sayShows();
	const mark = document.querySelector<HTMLMetaElement>('meta[name="tabbydock-attention"]');
	const written = mark && mark.content.trim();
	// Only when the mark is another: what a script has said since is not undone by a change of title
	if (written !== marked) {
		marked = written;
		setAttention(written === '' || Number(written));
	}
}

function onReady(): void {
	sayHead();
	sayCommands();
	if (document.querySelector('form[data-tabbydock-unsaved="now"]'))
		setUnsaved(true);
	// The page may change its title, and what it offers, at any time
	new MutationObserver(sayHead).observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['content'] });
	new MutationObserver(records => {
		const isOffer = (node: Node): boolean => node instanceof Element && (node.matches('[data-tabbydock-command]') || node.querySelector('[data-tabbydock-command]') !== null);
		if (records.some(each => each.type === 'attributes' ? isOffer(each.target) : [...each.addedNodes, ...each.removedNodes].some(isOffer)))
			sayCommands();
	}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-tabbydock-command', 'disabled'] });
}

function start(): void {
	(window as unknown as Record<symbol, string>)[PAGE_KEY] = page;
	say({ type: 'hello' });

	window.addEventListener('message', event => {
		const message = fromShell(event, origin, window.parent);
		if (message?.type === 'run')
			runnable.get(message.command)?.();
		else if (message?.type === 'changed')
			listeners.changed.forEach(listener => listener(message.names));
		else if (message) {
			isWelcome = true;
			const wasShown = isShown;
			isShown = message.type === 'welcome' ? message.isShown : message.type === 'shown';
			if (isShown !== wasShown)
				listeners[isShown ? 'shown' : 'hidden'].forEach(listener => listener());
		}
	});

	const guarded = (event: Event): boolean => event.target instanceof Element && event.target.closest('form[data-tabbydock-unsaved]') !== null;
	for (const type of ['input', 'change'])
		document.addEventListener(type, event => {
			if (guarded(event))
				setUnsaved(true);
		});
	document.addEventListener('reset', event => {
		if (guarded(event))
			setUnsaved(false);
	});
	// Heard at the shell, after every listener of the page: a form it kept from being sent is still unsaved
	window.addEventListener('submit', event => {
		if (guarded(event) && !event.defaultPrevented)
			setUnsaved(false);
	});
	window.addEventListener('beforeunload', event => {
		if (isUnsaved)
			event.preventDefault();
	});

	if (document.readyState === 'loading')
		document.addEventListener('DOMContentLoaded', onReady);
	else
		onReady();
}

start();
