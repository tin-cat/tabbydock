/**
 * The messages between the shell and the pages in its tabs, and between the windows of one session. This is the only
 * place where a message is received: `trusted` turns what the browser hands over into a message whose origin, sender
 * and shape are known, or into nothing, and every other module is given only its result.
 */
import type { Attention } from './attention.ts';
import { AREA_NAMES, type AreaName } from './layout.ts';

/** What a page offers to be done with it while its tab is the one worked in */
export interface PageCommand {
	id: string;
	title: string;
	icon: string | null;
	keywords: string;
}

/** From a page to its shell. [page] names the document that speaks: a tab goes from one to the next */
export type PageMessage = { page: string } & (
	/** Said by the first line of the page's script, before the page is complete */
	| { type: 'hello' }
	| { type: 'about'; title: string | null; icon: string | null }
	| { type: 'unsaved'; isUnsaved: boolean }
	| { type: 'attention'; attention: Attention }
	| { type: 'commands'; commands: PageCommand[] }
	| { type: 'open'; address: string; area: AreaName | null; background: boolean }
	/** What the shell was made with is no longer current. It carries nothing: the shell asks the application */
	| { type: 'refresh' }
	/** What the application keeps under these names has changed: the pages that show it are out of date */
	| { type: 'changed'; names: string[] }
	/** What the page shows, by the same names; and whether it sees to itself when that changes, or is loaded again */
	| { type: 'shows'; names: string[]; isOwn: boolean }
);

/** From the shell to a page */
export type ShellMessage =
	| { type: 'welcome'; isShown: boolean }
	| { type: 'shown' }
	| { type: 'hidden' }
	| { type: 'run'; command: string }
	/** Something the page shows has changed, and it said it sees to that itself */
	| { type: 'changed'; names: string[] };

/** A tab that is open in another window of the session */
export interface FarTab {
	id: string;
	title: string;
	icon: string | null;
	single: string | null;
}

/** Between the shell and those opened from it. A saved shell is raw: whoever takes it reads it with readSaved() */
export type PeerMessage =
	/** From an opened window: what it holds now */
	| { type: 'state'; saved: unknown }
	/** From an opened window: it is closing, and what it held goes back */
	| { type: 'back'; saved: unknown }
	/** To an opened window: the tabs open in the others */
	| { type: 'elsewhere'; tabs: FarTab[] }
	/** Either way: a tab is to be shown, in whichever window it is */
	| { type: 'show'; tab: string };

const MARK = 'tabbydock';
const AREAS: readonly unknown[] = AREA_NAMES;

type Raw = Record<string, unknown>;
const isText = (value: unknown, most = 300): value is string => typeof value === 'string' && value.length <= most;
/** Whether something is a mark, none, or how many things there are: none of them is false, and not 0 */
export const isAttention = (value: unknown): value is Attention => typeof value === 'boolean' || (Number.isSafeInteger(value) && value as number > 0);
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value);

/** The most names a page says at once, and the longest of them */
const NAMES = 50;
const NAME = 100;
/** Names of what an application keeps (`orders`, `order:1042`), as a page or another shell says them */
export const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.length <= NAMES && value.every(name => isText(name, NAME) && /^\S+$/.test(name));
/** The names written in a mark of a page, one after another with spaces between; what is too long or too many is left out */
export const namesOf = (written: string | null | undefined): string[] => [...new Set((written ?? '').split(/\s+/).filter(name => name !== '' && name.length <= NAME))].slice(0, NAMES);

/**
 * What [event] carries when it comes from this site ([origin]), from a window [who] knows and in a shape [read]
 * understands. [who] gives what the sender is to us, null for a stranger.
 */
function trusted<Sender, Message>(event: MessageEvent, origin: string, kind: string, who: (source: MessageEventSource) => Sender | null, read: (raw: Raw) => Message | null): { from: Sender; message: Message } | null {
	if (event.origin !== origin || !event.source)
		return null;
	const raw = event.data as Raw | null;
	if (typeof raw !== 'object' || raw === null || raw[MARK] !== kind)
		return null;
	const from = who(event.source);
	if (from === null)
		return null;
	const message = read(raw);
	return message && { from, message };
}

/** What a page of ours says. [tabOf]: the tab a window belongs to, null for any other window */
export function fromPage(event: MessageEvent, origin: string, tabOf: (source: MessageEventSource) => string | null): { from: string; message: PageMessage } | null {
	return trusted(event, origin, 'page', tabOf, raw => {
		const { page, type } = raw;
		if (!isText(page, 64))
			return null;
		switch (type) {
			case 'hello':
			case 'refresh':
				return { page, type };
			case 'about':
				return isTextOrNull(raw.title) && isTextOrNull(raw.icon) ? { page, type, title: raw.title, icon: raw.icon } : null;
			case 'unsaved':
				return typeof raw.isUnsaved === 'boolean' ? { page, type, isUnsaved: raw.isUnsaved } : null;
			case 'attention':
				return isAttention(raw.attention) ? { page, type, attention: raw.attention } : null;
			case 'commands':
				return Array.isArray(raw.commands) && raw.commands.length <= 200 && raw.commands.every(isCommand)
					? { page, type, commands: raw.commands.map(({ id, title, icon, keywords }) => ({ id, title, icon, keywords })) } : null;
			case 'changed':
				return isNames(raw.names) ? { page, type, names: raw.names } : null;
			case 'shows':
				return isNames(raw.names) && typeof raw.isOwn === 'boolean' ? { page, type, names: raw.names, isOwn: raw.isOwn } : null;
			case 'open':
				return isText(raw.address, 4000) && (raw.area === null || AREAS.includes(raw.area)) && typeof raw.background === 'boolean'
					? { page, type, address: raw.address, area: raw.area as AreaName | null, background: raw.background } : null;
			default:
				return null;
		}
	});
}

function isCommand(value: unknown): value is PageCommand {
	const raw = value as Raw | null;
	return typeof raw === 'object' && raw !== null && isText(raw.id, 64) && isText(raw.title) && isTextOrNull(raw.icon) && isText(raw.keywords);
}

/** What the shell says to one of its pages, heard in the page */
export function fromShell(event: MessageEvent, origin: string, parent: Window): ShellMessage | null {
	return trusted(event, origin, 'shell', source => source === parent || null, (raw): ShellMessage | null => {
		switch (raw.type) {
			case 'shown':
			case 'hidden':
				return { type: raw.type };
			case 'welcome':
				return typeof raw.isShown === 'boolean' ? { type: 'welcome', isShown: raw.isShown } : null;
			case 'run':
				return isText(raw.command, 64) ? { type: 'run', command: raw.command } : null;
			case 'changed':
				return isNames(raw.names) ? { type: 'changed', names: raw.names } : null;
			default:
				return null;
		}
	})?.message ?? null;
}

/** What another window of the session says. [isPeer]: whether a window is one that this one opened, or that opened it */
export function fromPeer(event: MessageEvent, origin: string, isPeer: (source: Window) => boolean): { from: Window; message: PeerMessage } | null {
	return trusted(event, origin, 'peer', source => isPeer(source as Window) ? source as Window : null, (raw): PeerMessage | null => {
		switch (raw.type) {
			case 'state':
			case 'back':
				return { type: raw.type, saved: raw.saved };
			case 'show':
				return isText(raw.tab, 32) ? { type: 'show', tab: raw.tab } : null;
			case 'elsewhere':
				return Array.isArray(raw.tabs) && raw.tabs.every(isFarTab) ? { type: 'elsewhere', tabs: raw.tabs } : null;
			default:
				return null;
		}
	});
}

function isFarTab(value: unknown): value is FarTab {
	const raw = value as Raw | null;
	return typeof raw === 'object' && raw !== null && isText(raw.id, 32) && isText(raw.title) && isTextOrNull(raw.icon) && isTextOrNull(raw.single);
}

/** Every message leaves through here, for this site alone: a frame gone to another one is not told anything */
function send(to: Window, origin: string, kind: string, message: object): void {
	to.postMessage({ ...message, [MARK]: kind }, origin);
}

export const toShell = (parent: Window, origin: string, message: PageMessage): void => send(parent, origin, 'page', message);
export const toPage = (page: Window, origin: string, message: ShellMessage): void => send(page, origin, 'shell', message);
export const toPeer = (peer: Window, origin: string, message: PeerMessage): void => send(peer, origin, 'peer', message);

/** Where a document keeps the name it speaks under, for the shell to tell it from the one that was there before */
export const PAGE_KEY = Symbol.for('tabbydock.page');
