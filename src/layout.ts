/**
 * Where the tabs of a shell are: the shell has areas, an area is divided into columns, a column may be divided into
 * rows, one of those into columns, and so on. What is not divided is a pane, which holds tabs in an order, one of them
 * shown. Every rule of that arrangement is here, as functions that take a layout and give back a new one. Nothing here
 * touches the document, and nothing here knows what a tab shows.
 */

export type SideName = 'left' | 'top' | 'right' | 'bottom';
export type AreaName = 'main' | SideName;

/** In the order the tabs of a shell are listed, which is that of reading */
export const AREA_NAMES: readonly AreaName[] = ['left', 'top', 'main', 'right', 'bottom'];

/** The size a side area has at first and the least it has, in pixels: how wide at the left and right, how high above and below */
export const SIDES: Readonly<Record<SideName, { usual: number; least: number }>> = {
	bottom: { usual: 240, least: 96 },
	top: { usual: 240, least: 96 },
	right: { usual: 420, least: 240 },
	left: { usual: 420, least: 240 },
};
export const SIDE_NAMES = Object.keys(SIDES) as SideName[];
/** Whether a side area stands beside the main one, and not above or below it */
export const isBeside = (side: SideName): boolean => side === 'left' || side === 'right';

/** A strip of tabs over the page of one of them */
export interface Pane {
	id: number;
	/** In the order of the strip; never empty, since a pane with no tab left is removed */
	tabs: string[];
	/** The one on screen, one of [tabs] */
	shown: string;
	/** Its share of the width or the height against its neighbours': 1 beside 1 is half each */
	size: number;
	/** Its page is put away, and only its tabs are seen. What is around it has its room */
	folded?: boolean;
}

/** A part that is divided: two parts or more, and none of them divided the same way, since those would be parts of this one */
export type Group = { id: number; size: number } & ({ columns: Part[] } | { rows: Part[] });
/** The ids of all parts are different */
export type Part = Pane | Group;
export type Way = 'columns' | 'rows';

/** An area at a side of the main one, there while it has a column. A side has as many as were taken to its edge */
export interface Side {
	id: number;
	side: SideName;
	columns: Part[];
	/** Its width at the left and right, its height above and below, in pixels */
	size: number;
	/** Taken to the edge of the shell by hand: what opens later stays inside it */
	edge: boolean;
}

export interface Layout {
	main: { columns: Part[] };
	/** The outermost first: one runs along the whole shell, but for the corners of those before it */
	sides: Side[];
	/** The size an area opened at each side is given: the last one that side was left with */
	sizes: Record<SideName, number>;
	/** The main area's pane last worked in: its shown tab is the one the rail and the address bar follow */
	mainPane: number | null;
	/** The pane last worked in, in any area: its shown tab is the one the keys and the palette act on */
	focusedPane: number | null;
}

/** Where a tab is taken */
export type MoveTarget =
	/** Into a strip, before the tab now at [index]; at the end past the last */
	| { kind: 'strip'; pane: number; index: number }
	/** Into a new pane at a side of another, the two sharing the room that one had */
	| { kind: 'split'; pane: number; side: SideName }
	/** Into an area: the main area's pane last worked in, the first of a side's innermost area */
	| { kind: 'area'; area: AreaName }
	/** Into an area of its own that runs along a whole edge of the shell, outside all the others */
	| { kind: 'edge'; side: SideName }
	/** Into a new pane in the gap before a part, all its neighbours giving it room */
	| { kind: 'before'; part: number }
	/** Into an area of its own in the gap between one at a side, by its id, and what is inside that */
	| { kind: 'inside'; area: number };

/** A gap between two parts of the shell */
export type Gap = MoveTarget & { kind: 'before' | 'inside' };

/** Where a new tab goes: a pane, or an area as MoveTarget's */
export interface Destination {
	pane?: number | null;
	area?: AreaName;
	/** Left behind the tab its pane shows */
	background?: boolean;
}

export function emptyLayout(): Layout {
	return {
		main: { columns: [] },
		sides: [],
		sizes: { left: SIDES.left.usual, top: SIDES.top.usual, right: SIDES.right.usual, bottom: SIDES.bottom.usual },
		mainPane: null,
		focusedPane: null,
	};
}

/** The areas at a side, in the order of reading: from the left and from the top */
export function sidesAt(layout: Layout, side: SideName): Side[] {
	const outermostFirst = layout.sides.filter(each => each.side === side);
	return side === 'left' || side === 'top' ? outermostFirst : outermostFirst.reverse();
}

/** The parts that [part] is divided into; null for a pane */
export const partsOf = (part: Part): { parts: Part[]; way: Way } | null =>
	'columns' in part ? { parts: part.columns, way: 'columns' } : 'rows' in part ? { parts: part.rows, way: 'rows' } : null;
const panesOf = (parts: Part[]): Pane[] => parts.flatMap(part => 'tabs' in part ? [part] : panesOf(partsOf(part)!.parts));

/** The panes of the main area, or of every area at a side, in the order of reading: column by column */
export function panesAt(layout: Layout, area: AreaName): Pane[] {
	const areas: { columns: Part[] }[] = area === 'main' ? [layout.main] : sidesAt(layout, area);
	return areas.flatMap(each => panesOf(each.columns));
}

export function allPanes(layout: Layout): Pane[] {
	return AREA_NAMES.flatMap(area => panesAt(layout, area));
}

export function paneById(layout: Layout, id: number | null): Pane | null {
	return allPanes(layout).find(pane => pane.id === id) ?? null;
}

/** Parts that stand together, and which of them */
export interface Place {
	parts: Part[];
	way: Way;
	index: number;
}

/** The way down to a part: its area's columns, and in each the one it is in, itself the last. Empty for one that is gone */
export function pathTo(layout: Layout, id: number | null): Place[] {
	const within = (parts: Part[], way: Way): Place[] => {
		for (const [index, part] of parts.entries()) {
			const divided = partsOf(part);
			const rest = divided ? within(divided.parts, divided.way) : [];
			if (part.id === id || rest.length)
				return [{ parts, way, index }, ...rest];
		}
		return [];
	};
	for (const { columns } of [layout.main, ...layout.sides]) {
		const path = within(columns, 'columns');
		if (path.length)
			return path;
	}
	return [];
}

/** Where a tab is, null when it is in no pane */
export function findTab(layout: Layout, tab: string): { area: AreaName; pane: Pane } | null {
	for (const area of AREA_NAMES)
		for (const pane of panesAt(layout, area))
			if (pane.tabs.includes(tab))
				return { area, pane };
	return null;
}

/** Every tab, area by area, pane by pane, in the order of the strips */
export function allTabs(layout: Layout): string[] {
	return allPanes(layout).flatMap(pane => pane.tabs);
}

/** The tab the rail and the address bar follow; null with no tab in the main area */
export function mainTab(layout: Layout): string | null {
	return paneById(layout, layout.mainPane)?.shown ?? null;
}

/** The tab the keys and the palette act on; null with no tab open */
export function focusedTab(layout: Layout): string | null {
	return paneById(layout, layout.focusedPane)?.shown ?? null;
}

/**
 * A new tab at the end of a pane's strip. A pane that is gone, or none named, is the area's own (areaPane()). A tab that
 * makes its pane is shown even when asked for in the background: a pane always shows one of its tabs.
 */
export function addTab(layout: Layout, tab: string, place: Destination = {}): Layout {
	const next = structuredClone(layout);
	if (findTab(next, tab))
		return next;
	const area = place.area ?? 'main';
	const pane = paneById(next, place.pane ?? null) ?? areaPane(next, area);
	if (!pane) {
		const made = newPane(next, tab);
		if (area === 'main')
			next.main.columns.push(made);
		else
			openSide(next, area, made);
		return place.background ? settle(next) : showTab(next, tab);
	}
	pane.tabs.push(tab);
	return place.background ? next : showTab(next, tab);
}

/** A tab on screen, its pane the one worked in, and opened if it was folded */
export function showTab(layout: Layout, tab: string): Layout {
	const next = structuredClone(layout);
	const found = findTab(next, tab);
	if (!found)
		return next;
	found.pane.shown = tab;
	delete found.pane.folded;
	next.focusedPane = found.pane.id;
	if (found.area === 'main')
		next.mainPane = found.pane.id;
	return next;
}

/**
 * A tab taken out. Its pane shows the tab that took its place (the last one when it was the last), or the one it
 * showed when that was another. A pane left with no tab is removed.
 */
export function removeTab(layout: Layout, tab: string): Layout {
	const next = structuredClone(layout);
	const found = findTab(next, tab);
	if (!found)
		return next;
	takeOut(next, found.pane, tab);
	return settle(next, layout);
}

/**
 * A tab taken where [target] says, and shown there. Nothing changes when the pane or column named is gone, when
 * the tab is already in the area named, when a pane would be split by its only tab, or when the tab has the edge or the
 * gap named to itself.
 */
export function moveTab(layout: Layout, tab: string, target: MoveTarget): Layout {
	const next = structuredClone(layout);
	const from = findTab(next, tab);
	if (!from)
		return next;

	if (target.kind === 'area') {
		if (from.area === target.area)
			return next;
		takeOut(next, from.pane, tab);
		return addTab(settle(next, layout), tab, { area: target.area });
	}

	if (target.kind === 'edge') {
		const { side } = target;
		if (hasEdge(next, tab, side))
			return next;
		const own = ownArea(next, from.pane, tab, side);
		next.sides.unshift({ ...own, edge: true });
		return showTab(settle(next, layout), tab);
	}

	if (target.kind === 'inside') {
		const outer = next.sides.find(each => each.id === target.area);
		if (!outer || hasGap(next, tab, target))
			return next;
		const own = ownArea(next, from.pane, tab, outer.side);
		next.sides.splice(next.sides.indexOf(outer) + 1, 0, { ...own, edge: outer.edge });
		return showTab(settle(next, layout), tab);
	}

	if (target.kind === 'before') {
		const place = pathTo(next, target.part).at(-1);
		if (!place || hasGap(next, tab, target))
			return next;
		const { parts, index } = place;
		const made = newPane(next, tab);
		// As big as the two beside it are on average
		made.size = (parts[index]!.size + parts[Math.max(0, index - 1)]!.size) / 2;
		parts.splice(index, 0, made);
		takeOut(next, from.pane, tab);
		return showTab(settle(next, layout), tab);
	}

	const to = paneById(next, target.pane);
	if (!to)
		return next;

	if (target.kind === 'split') {
		if (isAlone(to, tab))
			return next;
		const { parts, way, index } = pathTo(next, to.id).at(-1)!;
		const made = newPane(next, tab);
		const isAfter = target.side === 'right' || target.side === 'bottom';
		if (way === (isBeside(target.side) ? 'columns' : 'rows')) {
			made.size = to.size /= 2;
			parts.splice(isAfter ? index + 1 : index, 0, made);
		}
		else {
			const both = isAfter ? [to, made] : [made, to];
			parts[index] = { id: made.id + 1, size: to.size, ...isBeside(target.side) ? { columns: both } : { rows: both } };
			to.size = 1;
		}
		takeOut(next, from.pane, tab);
		return showTab(settle(next, layout), tab);
	}

	// The place is counted with the tab still where it is: taken out of the same strip, those after it move up one
	const index = Math.max(0, Math.min(target.index, to.tabs.length));
	if (to === from.pane) {
		const current = to.tabs.indexOf(tab);
		to.tabs.splice(current, 1);
		to.tabs.splice(current < index ? index - 1 : index, 0, tab);
	}
	else {
		to.tabs.splice(index, 0, tab);
		takeOut(next, from.pane, tab);
	}
	return showTab(settle(next, layout), tab);
}

/** The shares of a part and of the one before it, as the line between them left them */
export function resizeParts(layout: Layout, id: number, sizeBefore: number, size: number): Layout {
	const next = structuredClone(layout);
	const { parts, index } = pathTo(next, id).at(-1) ?? { parts: [], index: 0 };
	if (index > 0 && sizeBefore > 0 && size > 0)
		[parts[index - 1]!.size, parts[index]!.size] = [sizeBefore, size];
	return next;
}

/** The size of an area at a side, by its id. The next one opened there gets it too */
export function resizeSide(layout: Layout, id: number, size: number): Layout {
	const next = structuredClone(layout);
	const area = next.sides.find(each => each.id === id);
	if (area)
		area.size = next.sizes[area.side] = Math.max(SIDES[area.side].least, Math.round(size));
	return next;
}

/** The area at [side] that holds [tab] and nothing else */
export function areaOfItsOwn(layout: Layout, tab: string, side: SideName): Side | null {
	return layout.sides.find(({ side: at, columns }) => at === side && columns.length === 1 && isAlone(columns[0]!, tab)) ?? null;
}

/** Whether [tab] has a whole edge of the shell to itself: there is nowhere further out to take it */
export function hasEdge(layout: Layout, tab: string, side: SideName): boolean {
	const own = areaOfItsOwn(layout, tab, side);
	// Only the area of the opposite side may be before it: they do not touch
	return own !== null && !layout.sides.slice(0, layout.sides.indexOf(own)).some(each => each.side !== OPPOSITE[side]);
}

/** Whether a part is a pane with [tab] and nothing else */
export const isAlone = (part: Part, tab: string): boolean => 'tabs' in part && part.tabs.length === 1 && part.shown === tab;

/** Whether [tab] is alone at a side of the gap named: there, it would lie as it does now */
export function hasGap(layout: Layout, tab: string, target: Gap): boolean {
	if (target.kind === 'before') {
		const { parts, index } = pathTo(layout, target.part).at(-1) ?? { parts: [], index: 0 };
		return parts.slice(Math.max(0, index - 1), index + 1).some(part => isAlone(part, tab));
	}
	const outer = layout.sides.findIndex(each => each.id === target.area);
	const own = areaOfItsOwn(layout, tab, layout.sides[outer]!.side);
	const index = own ? layout.sides.indexOf(own) : -1;
	// Those of the opposite side do not touch it
	return index === outer || (index > outer && layout.sides.slice(outer + 1, index).every(each => each.side === OPPOSITE[own!.side]));
}

/** The main area, with no tab, closed: the area at a side that is next to all of it is the main one from then on */
export function closeMain(layout: Layout): Layout {
	const next = structuredClone(layout);
	const inner = next.main.columns.length ? undefined : next.sides.pop();
	if (inner)
		next.main.columns = inner.columns;
	return settle(next);
}

export type Direction = 'left' | 'right' | 'up' | 'down';
/** Which way the parts lie among which one is folded in a direction */
export const wayOf = (direction: Direction): Way => direction === 'left' || direction === 'right' ? 'columns' : 'rows';

/** Whether nothing of a part is open */
const isFolded = (part: Part): boolean => partsOf(part)?.parts.every(isFolded) ?? (part as Pane).folded === true;

/** Whether a pane can be folded: something else is open to have its room, or the main area is empty */
export function canFold(layout: Layout, id: number): boolean {
	return paneById(layout, id) !== null && (!layout.main.columns.length || panesOnScreen(layout).some(pane => pane.id !== id));
}

/** A pane folded: another one is worked in from then on. Nothing changes when it cannot be */
export function foldPane(layout: Layout, id: number): Layout {
	const next = structuredClone(layout);
	if (canFold(next, id))
		paneById(next, id)!.folded = true;
	return settle(next, layout);
}

/** Every pane open */
export function unfoldAll(layout: Layout): Layout {
	const next = structuredClone(layout);
	allPanes(next).forEach(pane => delete pane.folded);
	return settle(next);
}

/** How what is folded lies */
export interface Folds {
	/** The direction in which each part with nothing open is folded, by its id */
	parts: Map<number, Direction>;
	/** The same of each area with nothing open */
	main: Direction | null;
	sides: Map<number, Direction>;
	/** The area at a side that has the room of the main one, while that is folded */
	filler: Side | null;
}

/**
 * A part is folded towards the end of those it stands among: a column to a side, a row up or down. When all of them are,
 * they are folded together, as the part that they make. An area at a side is folded to its side; the main one, with
 * all that is inside the first area at a side that is open, away from that one.
 */
export function foldsOf(layout: Layout): Folds {
	const isWhole = ({ columns }: { columns: Part[] }): boolean => columns.length > 0 && columns.every(isFolded);
	const parts = new Map<number, Direction>();
	const walk = (among: Part[], way: Way, together: Direction | null): void => among.forEach((part, index) => {
		const isLast = index > 0 && index === among.length - 1;
		const own = together ?? (!isFolded(part) ? null : way === 'columns' ? isLast ? 'right' : 'left' : isLast ? 'down' : 'up');
		if (own)
			parts.set(part.id, own);
		const divided = partsOf(part);
		if (divided)
			walk(divided.parts, divided.way, own);
	});
	const filled = isWhole(layout.main) ? layout.sides.findLastIndex(each => !isWhole(each)) : -1;
	const filler = layout.sides[filled] ?? null;
	const main = filler && TOWARDS[OPPOSITE[filler.side]];
	const sides = new Map<number, Direction>();
	layout.sides.forEach((each, index) => {
		const own = filler && index > filled ? main : isWhole(each) ? TOWARDS[each.side] : null;
		if (own)
			sides.set(each.id, own);
		walk(each.columns, 'columns', own);
	});
	walk(layout.main.columns, 'columns', main);
	return { parts, main, sides, filler };
}

/** The direction a pane is folded in, or would be; null for one that cannot be */
export function foldTowards(layout: Layout, id: number): Direction | null {
	if (!paneById(layout, id)?.folded && !canFold(layout, id))
		return null;
	return foldsOf(foldPane(layout, id)).parts.get(id) ?? null;
}

const SIDE_TOWARDS: Record<Direction, SideName> = { left: 'left', right: 'right', up: 'top', down: 'bottom' };
const TOWARDS: Record<SideName, Direction> = { left: 'left', right: 'right', top: 'up', bottom: 'down' };
const OPPOSITE: Record<SideName, SideName> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

/**
 * Where a tab goes one step in a direction: to the part beside its own that way, however they are divided, over to the next
 * area that way, and from the last one out to an area of its own along the shell's edge. Null where there is nothing
 * that way.
 */
export function moveTowards(layout: Layout, tab: string, direction: Direction): MoveTarget | null {
	const from = findTab(layout, tab);
	if (!from)
		return null;
	const side = SIDE_TOWARDS[direction];
	const by = side === 'left' || side === 'top' ? -1 : 1;
	const way = isBeside(side) ? 'columns' : 'rows';
	/** Into parts that stand in [as], by the pane met first */
	const into = (parts: Part[], as: Way): MoveTarget => {
		const part = parts.at(as === way && by < 0 ? -1 : 0)!;
		const divided = partsOf(part);
		return divided ? into(divided.parts, divided.way) : { kind: 'strip', pane: part.id, index: (part as Pane).tabs.length };
	};
	const path = pathTo(layout, from.pane.id);
	for (const { parts, way: as, index } of path.toReversed()) {
		const beside = as === way ? parts[index + by] : undefined;
		if (beside)
			return into([beside], as);
	}
	if (from.area === side || from.area === OPPOSITE[side]) {
		const areas = sidesAt(layout, from.area);
		const next = areas[areas.findIndex(each => each.columns === path[0]!.parts) + by];
		if (next)
			return into(next.columns, 'columns');
		if (from.area === side)
			return hasEdge(layout, tab, side) ? null : { kind: 'edge', side };
		return isBeside(side) && layout.main.columns.length ? into(layout.main.columns, 'columns') : { kind: 'area', area: 'main' };
	}
	// Above and below, left and right only go along the columns
	return from.area === 'main' || !isBeside(side) ? { kind: 'area', area: side } : null;
}

/** The panes whose page a person sees: all but the folded ones */
export function panesOnScreen(layout: Layout): Pane[] {
	return allPanes(layout).filter(pane => !pane.folded);
}

/**
 * The same layout as a narrow screen has room for: every tab in one strip, those of the areas one after another, and the
 * one worked in shown. It is only for drawing: what is changed is always the whole layout, which is there again when the
 * screen is wide.
 */
export function narrowed(layout: Layout): Layout {
	const pane = paneById(layout, layout.focusedPane) ?? allPanes(layout)[0];
	return { ...layout, main: { columns: pane ? [{ id: pane.id, tabs: allTabs(layout), shown: pane.shown, size: 1 }] : [] }, sides: [] };
}

/** Every tab back in one pane of the main area, in the order they stood, the one worked in still shown */
export function resetLayout(layout: Layout): Layout {
	const next = emptyLayout();
	const tabs = allTabs(layout);
	if (tabs.length)
		next.main.columns.push({ id: 1, tabs, shown: focusedTab(layout) ?? tabs[0]!, size: 1 });
	return settle(next);
}

/** Where a tab goes when only an area is named: the main area's pane last worked in, the first of a side's innermost area */
export function areaPane(layout: Layout, area: AreaName): Pane | null {
	return (area === 'main' ? paneById(layout, layout.mainPane) : panesOf(layout.sides.findLast(each => each.side === area)?.columns ?? [])[0]) ?? null;
}

/** The part after it is free for a group too */
function newPane(layout: Layout, tab: string): Pane {
	const idsOf = (parts: Part[]): { id: number }[] => parts.flatMap(part => [part, ...idsOf(partsOf(part)?.parts ?? [])]);
	return { id: freeId([layout.main, ...layout.sides].flatMap(area => idsOf(area.columns))), tabs: [tab], shown: tab, size: 1 };
}

/** An area at a side that has none: outside those that are there in the order of SIDES, but inside those taken to an edge */
function openSide(layout: Layout, side: SideName, column: Part): void {
	const { sides } = layout;
	const inside = sides.findLastIndex(each => each.edge) + 1;
	const before = sides.findIndex((each, index) => index >= inside && SIDE_NAMES.indexOf(each.side) > SIDE_NAMES.indexOf(side));
	sides.splice(before < 0 ? sides.length : before, 0, { id: freeId(sides), side, columns: [column], size: layout.sizes[side], edge: false });
}

/** An area at [side] with nothing but [tab], taken out of where it was: the one it had to itself, as big as it was, or a new one */
function ownArea(layout: Layout, pane: Pane, tab: string, side: SideName): Side {
	const own = areaOfItsOwn(layout, tab, side);
	if (own) {
		layout.sides.splice(layout.sides.indexOf(own), 1);
		return own;
	}
	const made = { id: freeId(layout.sides), side, columns: [newPane(layout, tab)], size: layout.sizes[side], edge: false };
	takeOut(layout, pane, tab);
	return made;
}

function freeId(taken: { id: number }[]): number {
	return Math.max(0, ...taken.map(each => each.id)) + 1;
}

/** Takes [tab] out of [pane], changed in place, and the pane out of where it stands when it is left empty */
function takeOut(layout: Layout, pane: Pane, tab: string): void {
	const at = pane.tabs.indexOf(tab);
	pane.tabs.splice(at, 1);
	if (pane.tabs.length) {
		if (pane.shown === tab)
			pane.shown = pane.tabs[Math.min(at, pane.tabs.length - 1)]!;
		return;
	}
	const path = pathTo(layout, pane.id);
	const { parts, index } = path.at(-1)!;
	parts.splice(index, 1);
	const outer = path.at(-2);
	// What was divided in two is not divided any more
	if (outer && parts.length === 1)
		outer.parts.splice(outer.index, 1, ...undivided(parts[0]!, outer.parts[outer.index]!.size, outer.way));
	layout.sides = layout.sides.filter(each => each.columns.length);
}

/** [part] as it stands among parts in [way], in a room of [size]: divided that way too, its own parts are what stands there */
export function undivided(part: Part, size: number, way: Way): Part[] {
	const divided = partsOf(part);
	if (divided?.way !== way)
		return [Object.assign(part, { size })];
	const whole = divided.parts.reduce((sum, each) => sum + each.size, 0);
	return divided.parts.map(each => Object.assign(each, { size: each.size * size / whole }));
}

/**
 * The panes worked in, made to name panes that are there. One that is gone hands the work to the one that took its
 * place as [before] had it, then to those around, else to the main area's, else to whichever is on screen. With
 * everything folded there would be nothing to fill the shell: what would be worked in is opened.
 */
export function settle(layout: Layout, before: Layout = layout): Layout {
	const heir = (id: number | null, among: Pane[]): number | null => {
		const next = pathTo(before, id).reverse().flatMap(({ parts, index }) => panesOf([...parts.slice(index), ...parts.slice(0, index).reverse()]));
		return next.find(pane => among.some(each => each.id === pane.id))?.id ?? null;
	};
	if (!panesAt(layout, 'main').some(pane => pane.id === layout.mainPane))
		layout.mainPane = heir(layout.mainPane, allPanes(layout)) ?? panesAt(layout, 'main')[0]?.id ?? null;

	if (layout.main.columns.length && !panesOnScreen(layout).length)
		delete paneById(layout, heir(layout.focusedPane, allPanes(layout)) ?? layout.mainPane)!.folded;
	const onScreen = panesOnScreen(layout);
	const isOnScreen = (id: number | null): boolean => onScreen.some(pane => pane.id === id);
	if (!isOnScreen(layout.focusedPane))
		layout.focusedPane = heir(layout.focusedPane, onScreen) ?? (isOnScreen(layout.mainPane) ? layout.mainPane : onScreen[0]?.id ?? null);
	return layout;
}
