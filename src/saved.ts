/**
 * A shell as it is kept between visits, and how one is read back. What was kept may be old, cut short or written by
 * someone else, so nothing of it is believed: a valid shell is built from the parts of it that make sense.
 */
import { tabAddress, type Site } from './addresses.ts';
import type { Attention } from './attention.ts';
import { isColorId } from './colors.ts';
import { currentDesktop, freeNumber, NAME_LIMIT, withLayout, type Desktop, type Desktops } from './desktops.ts';
import { addTab, allPanes, allTabs, emptyLayout, settle, SIDE_NAMES, SIDES, undivided, type Layout, type Part, type Way } from './layout.ts';
import { isAttention } from './protocol.ts';
import { HISTORY_LIMIT } from './tabs.ts';

export interface SavedTab {
	id: string;
	title: string;
	icon: string | null;
	single: string | null;
	history: string[];
	position: number;
	/** How far its page was scrolled, across and down */
	scroll: [number, number];
	/** What its page last asked for: known until the page is loaded again, and says so itself */
	attention: Attention;
}

export interface SavedShell {
	version: 1;
	tabs: SavedTab[];
	desktops: Desktops;
	isRailFolded: boolean;
}

/** An arrangement saved under a name: that of one desktop, with its tabs */
export interface SavedLayout {
	version: 1;
	tabs: SavedTab[];
	layout: Layout;
}

/** The most tabs read back, and the most desktops */
const TABS_LIMIT = 200;
/** How deep an area is divided, at the most, when read back */
const DEPTH_LIMIT = 40;

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw => typeof value === 'object' && value !== null ? value as Raw : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const number = (value: unknown, usual: number): number => typeof value === 'number' && Number.isFinite(value) ? value : usual;
const text = (value: unknown): string | null => typeof value === 'string' && value !== '' ? value.slice(0, 300) : null;

/** The shell [raw] describes, null when it describes none. One with a layout, and no desktops, has that one */
export function readSaved(raw: unknown, site: Site): SavedShell | null {
	const saved = record(raw);
	if (saved.version !== 1)
		return null;
	const tabs = new Map<string, SavedTab>();
	for (const each of list(saved.tabs).slice(0, TABS_LIMIT)) {
		const tab = readTab(record(each), site);
		if (tab && !tabs.has(tab.id))
			tabs.set(tab.id, tab);
	}
	return { version: 1, tabs: [...tabs.values()], desktops: readDesktops(saved, [...tabs.keys()]), isRailFolded: saved.isRailFolded === true };
}

function readDesktops(saved: Raw, tabs: string[]): Desktops {
	const { list: written, current } = record(saved.desktops);
	const left = new Set(tabs);
	const read: Desktop[] = [];
	for (const each of (list(written).length ? list(written).slice(0, TABS_LIMIT) : [{ layout: saved.layout }]).map(record)) {
		const taken = read.map(desktop => desktop.id);
		const isId = Number.isSafeInteger(each.id) && each.id as number > 0 && !taken.includes(each.id as number);
		read.push({ id: isId ? each.id as number : freeNumber(taken), name: (text(each.name) ?? '').trim().slice(0, NAME_LIMIT), color: isColorId(each.color) ? each.color : null, layout: readLayout(record(each.layout), left) });
	}
	const first = read[0]!;
	const desktops = { list: read, current: read.find(each => each.id === current)?.id ?? first.id };
	// A tab with a page and no place is not lost
	return left.size ? withLayout(desktops, first.id, [...left].reduce((next, tab) => addTab(next, tab, { background: true }), first.layout)) : desktops;
}

function readTab(raw: Raw, site: Site): SavedTab | null {
	// The id becomes part of ids in the document
	if (typeof raw.id !== 'string' || !/^[a-z0-9]{1,32}$/.test(raw.id))
		return null;
	const addresses = list(raw.history).slice(-HISTORY_LIMIT * 2).map(address => typeof address === 'string' ? tabAddress(site, address) : null);
	const position = number(raw.position, -1) - Math.max(0, list(raw.history).length - HISTORY_LIMIT * 2);
	// The page it showed must be one a tab may show; of the others, those that are not are left out
	if (addresses[position] == null)
		return null;
	const history = addresses.filter(address => address !== null);
	const scroll = list(raw.scroll).map(each => Math.max(0, number(each, 0)));
	return {
		id: raw.id,
		title: text(raw.title) ?? '',
		icon: text(raw.icon),
		single: text(raw.single),
		history,
		position: addresses.slice(0, position).filter(address => address !== null).length,
		scroll: [scroll[0] ?? 0, scroll[1] ?? 0],
		attention: isAttention(raw.attention) ? raw.attention : false,
	};
}

/** [left]: the tabs that have no place yet. Those that find one here are taken out of it */
function readLayout(raw: Raw, left: Set<string>): Layout {
	const layout = emptyLayout();
	// All is numbered again, so that no two share a number
	const numbers = new Map<unknown, number>();
	const shareOf = (value: unknown): number => Math.max(0, number(value, 1)) || 1;
	const freshId = (written: unknown): number => {
		const id = numbers.size + 1;
		numbers.set(numbers.has(written) ? Symbol() : written, id);
		return id;
	};
	/** Parts that stand in [way]. Put right as they are read: a part of one part is that one, and none is divided as those around it */
	const readParts = (written: unknown, way: Way, depth: number): Part[] => list(written).map(record).flatMap(each => {
		const size = shareOf(each.size);
		const inner = way === 'columns' ? 'rows' : 'columns';
		if (each[inner] === undefined && each[way] === undefined) {
			const held = list(each.tabs).filter((tab): tab is string => typeof tab === 'string' && left.delete(tab));
			return held.length ? [{ id: freshId(each.id), tabs: held, shown: held.find(tab => tab === each.shown) ?? held[0]!, size, ...each.folded === true ? { folded: true } : {} }] : [];
		}
		const as = each[inner] === undefined ? way : inner;
		const parts = depth < DEPTH_LIMIT ? readParts(each[as], as, depth + 1) : [];
		if (parts.length < 2)
			return parts.flatMap(part => undivided(part, size, way));
		return undivided({ id: freshId(each.id), size, ...as === 'rows' ? { rows: parts } : { columns: parts } }, size, way);
	});
	const readColumns = (written: unknown): Part[] => readParts(written, 'columns', 0);
	layout.main.columns = readColumns(record(raw.main).columns);
	for (const side of SIDE_NAMES)
		layout.sizes[side] = Math.max(SIDES[side].least, number(record(raw.sizes)[side], SIDES[side].usual));
	for (const each of list(raw.sides).map(record)) {
		const side = SIDE_NAMES.find(name => name === each.side);
		const columns = side ? readColumns(each.columns) : [];
		if (side && columns.length)
			layout.sides.push({ id: layout.sides.length + 1, side, columns, size: Math.max(SIDES[side].least, number(each.size, layout.sizes[side])), edge: each.edge === true });
	}
	layout.mainPane = numbers.get(raw.mainPane) ?? null;
	layout.focusedPane = numbers.get(raw.focusedPane) ?? null;
	return settle(layout);
}

/**
 * The desktop on the screen in [saved], put in a shell that has tabs already. A tab of it whose page is open, or the
 * view it is, takes the open one's place, so that page is not loaded again, and what was typed in it stays. The others
 * are given new ids, since a tab open now may be the one that was saved, gone elsewhere. Gives the layout, the tabs to
 * make and those of [open] that are not in it.
 */
export function mergeSaved({ tabs, desktops }: SavedShell, open: readonly { id: string; address: string; single: string | null }[], newId: () => string): { layout: Layout; make: SavedTab[]; leave: string[] } {
	const free = new Map(open.map(tab => [tab.id, tab]));
	const ids = new Map<string, string>();
	const make: SavedTab[] = [];
	const layout = structuredClone(currentDesktop(desktops).layout);
	const placed = new Set(allTabs(layout));
	for (const tab of tabs.filter(each => placed.has(each.id))) {
		const same = [...free.values()].find(each => each.single === tab.single && (tab.single !== null || each.address === tab.history[tab.position]))?.id;
		if (same === undefined)
			make.push({ ...tab, id: newId() });
		else
			free.delete(same);
		ids.set(tab.id, same ?? make.at(-1)!.id);
	}
	for (const pane of allPanes(layout)) {
		pane.tabs = pane.tabs.map(tab => ids.get(tab)!);
		pane.shown = ids.get(pane.shown)!;
	}
	return { layout, make, leave: [...free.keys()] };
}
