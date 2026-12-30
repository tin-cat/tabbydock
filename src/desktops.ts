/**
 * The desktops of a shell: arrangements of tabs side by side, one of them on the screen. A tab is in one of them. As
 * in layout.ts, these are functions that take the desktops and give back new ones, and nothing here touches the document.
 */
import { addTab, allTabs, emptyLayout, findTab, removeTab, showTab, type AreaName, type Layout, type MoveTarget, type Pane } from './layout.ts';

export interface Desktop {
	/** The least number that was free when it was made. It is not what it is called by, which is its place */
	id: number;
	/** The name it was given, empty with none */
	name: string;
	/** The id of the colour it was given, null with none */
	color: string | null;
	layout: Layout;
}

export interface Desktops {
	/** In their order; never empty */
	list: Desktop[];
	/** The one on the screen, by its id */
	current: number;
}

/** Where a tab is taken when it is dragged or moved: a place in its desktop, or another one, null for a new one */
export type TabTarget = MoveTarget | { kind: 'desktop'; desktop: number | null };

/** The longest name a desktop is given */
export const NAME_LIMIT = 60;

export function oneDesktop(layout: Layout = emptyLayout()): Desktops {
	return { list: [{ id: 1, name: '', color: null, layout }], current: 1 };
}

export function desktopById(desktops: Desktops, id: number): Desktop | null {
	return desktops.list.find(each => each.id === id) ?? null;
}

export function currentDesktop(desktops: Desktops): Desktop {
	return desktopById(desktops, desktops.current)!;
}

/** Where a tab is, null when it is in no desktop */
export function placeOf(desktops: Desktops, tab: string): { desktop: Desktop; area: AreaName; pane: Pane } | null {
	for (const desktop of desktops.list) {
		const found = findTab(desktop.layout, tab);
		if (found)
			return { desktop, ...found };
	}
	return null;
}

/** The desktops with another layout in one of them */
export function withLayout(desktops: Desktops, id: number, layout: Layout): Desktops {
	return { ...desktops, list: desktops.list.map(each => each.id === id ? { ...each, layout } : each) };
}

/** The least number no desktop has */
export function freeNumber(taken: readonly number[]): number {
	let id = 1;
	while (taken.includes(id))
		id++;
	return id;
}

/** One more at the end, on the screen */
export function addDesktop(desktops: Desktops, name = '', layout: Layout = emptyLayout()): Desktops {
	const id = freeNumber(desktops.list.map(each => each.id));
	return { list: [...desktops.list, { id, name, color: null, layout }], current: id };
}

export function renameDesktop(desktops: Desktops, id: number, name: string): Desktops {
	return { ...desktops, list: desktops.list.map(each => each.id === id ? { ...each, name: name.trim().slice(0, NAME_LIMIT) } : each) };
}

export function colorDesktop(desktops: Desktops, id: number, color: string | null): Desktops {
	return { ...desktops, list: desktops.list.map(each => each.id === id ? { ...each, color } : each) };
}

/** Without one of them, and its tabs. When it was on the screen the one that takes its place is; the only one stays */
export function removeDesktop(desktops: Desktops, id: number): Desktops {
	const index = desktops.list.findIndex(each => each.id === id);
	if (index < 0 || desktops.list.length === 1)
		return desktops;
	const list = desktops.list.toSpliced(index, 1);
	return { list, current: desktops.current === id ? (list[index] ?? list.at(-1)!).id : desktops.current };
}

/** Another one on the screen; the same when there is none of that number */
export function goToDesktop(desktops: Desktops, id: number): Desktops {
	return desktopById(desktops, id) ? { ...desktops, current: id } : desktops;
}

/**
 * The desktops there were on the screen before, the latest first, once [next] takes the place of [desktops]. [left]:
 * those until now. One that is closed is not gone back to: the one before it is.
 */
export function leftBefore(left: readonly number[], desktops: Desktops, next: Desktops): number[] {
	return [...new Set([desktops.current, ...left])].filter(id => id !== next.current && desktopById(next, id));
}

/** A tab on the screen, with the desktop it is in */
export function showAnywhere(desktops: Desktops, tab: string): Desktops {
	const desktop = placeOf(desktops, tab)?.desktop;
	return desktop ? goToDesktop(withLayout(desktops, desktop.id, showTab(desktop.layout, tab)), desktop.id) : desktops;
}

/** Without a tab, wherever it was */
export function removeAnywhere(desktops: Desktops, tab: string): Desktops {
	const desktop = placeOf(desktops, tab)?.desktop;
	return desktop ? withLayout(desktops, desktop.id, removeTab(desktop.layout, tab)) : desktops;
}

/** A tab taken to another desktop, shown there in the area it was in. The one on the screen stays there */
export function takeToDesktop(desktops: Desktops, tab: string, id: number): Desktops {
	const from = placeOf(desktops, tab);
	const to = desktopById(desktops, id);
	if (!from || !to || from.desktop === to)
		return desktops;
	return withLayout(removeAnywhere(desktops, tab), id, addTab(to.layout, tab, { area: from.area }));
}

/** The tabs of all of them, in the order of the desktops and of the strips in each */
export function everyTab(desktops: Desktops): string[] {
	return desktops.list.flatMap(each => allTabs(each.layout));
}
