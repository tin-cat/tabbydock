/**
 * Draws a layout: the parts each area is divided into, down to the panes, each pane its strip of tabs over the place of its page (its slot). What is
 * already drawn is kept and changed in place, never drawn again, so the focus, a drag and what a screen reader is
 * reading outlive any change around them.
 */
import { createMark, type Attention, type Mark } from './attention.ts';
import type { TabTarget } from './desktops.ts';
import { createDragging, type Landing } from './dragging.ts';
import { arrange, icon, iconButton, make, type IconName, panelElementId, setText, tabElementId } from './elements.ts';
import { foldsOf, foldTowards, hasEdge, hasGap, isAlone, isBeside, partsOf, pathTo, SIDE_NAMES, SIDES, sidesAt, wayOf, type AreaName, type Direction, type Folds, type Gap, type Layout, type Pane, type Part, type Side, type SideName, type Way } from './layout.ts';
import { makeLine, type Line } from './lines.ts';
import { areaNames, type Texts } from './texts.ts';

/** What the dock shows of a tab */
export interface TabView {
	title: string;
	icon: string | null;
	badge: string | null;
	attention: Attention;
	isUnsaved: boolean;
	/** What it shows has changed since, and it could not be loaded again */
	isStale: boolean;
	isReusable: boolean;
	isLoading: boolean;
	isAsleep: boolean;
	canGoBack: boolean;
	canGoForward: boolean;
}

/** Where a tab's page goes, and whether it is seen */
export interface Placement {
	slot: HTMLElement;
	isShown: boolean;
}

export interface DockEvents {
	getTab(tab: string): TabView;
	drawIcon(name: string): Element | null;
	/** What stands at the end of the last strip of an area; of a side with several, of its innermost */
	endButton(area: AreaName): HTMLElement | null;
	/** Whether tabs are moved by dragging them */
	canDrag(): boolean;
	onShow(tab: string): void;
	/** [isByKey]: closed from the strip with the keyboard, whose focus stays in the strip */
	onClose(tab: string, isByKey: boolean): void;
	onStep(tab: string, step: -1 | 1): void;
	/** The "+" of a pane's strip; null for the main area with no pane */
	onNewTab(pane: number | null, area: AreaName, button: HTMLElement): void;
	/** The main area, with no tab, is closed for the others to have its place */
	onCloseMain(): void;
	onMenu(tab: string, at: Element | { x: number; y: number }): void;
	/** Where a tab let go at a point would land out of the dock; undefined where there is nothing for one */
	landingOutside(tab: string, x: number, y: number): Landing | null | undefined;
	onMove(tab: string, target: TabTarget): void;
	/** A pane is folded; and a folded one is opened, on the tab it showed */
	onFold(pane: number): void;
	onUnfold(tab: string): void;
	/** The shares of a part and of the one before it */
	onSizes(part: number, sizeBefore: number, size: number): void;
	/** Of an area at a side, by its id */
	onAreaSize(area: number, size: number): void;
	/** Where the page of every tab drawn is now; a tab that is not in it is not on the screen */
	onPlace(placements: Map<string, Placement>): void;
}

export interface Dock {
	render(layout: Layout): void;
	focusTab(tab: string): void;
	/** The element of the tab, to open its menu by */
	tabElement(tab: string): Element | null;
	/** Leaves a tab that is being dragged where it was; false when none is */
	cancelDrag(): boolean;
	destroy(): void;
}

interface TabPart {
	element: HTMLElement;
	button: HTMLButtonElement;
	icon: HTMLElement;
	iconName: string | null;
	title: HTMLElement;
	badge: HTMLElement;
	mark: Mark;
	unsaved: HTMLElement;
}

interface PanePart {
	element: HTMLElement;
	strip: HTMLElement;
	list: HTMLElement;
	slot: HTMLElement;
	back: HTMLButtonElement;
	forward: HTMLButtonElement;
	more: HTMLButtonElement;
	plus: HTMLButtonElement;
	fold: HTMLButtonElement;
	/** What its fold button is drawn as */
	foldIcon: IconName | null;
	area: AreaName;
	pane: Pane | null;
}

/** The main area with no tab still has a strip, to open one from: that of a pane with this id */
const NO_PANE = 0;
/** What the line of each side area is called */
const LINE_TEXTS = { left: 'resizeLeft', top: 'resizeTop', right: 'resizeRight', bottom: 'resizeBottom' } as const;
/** The least a column and a row are narrowed to by their lines, and the least the main area is left with */
const LEAST = { columns: 160, rows: 96, mainWidth: 240, mainHeight: 120 };
/**
 * How near an edge of the shell a tab opens an area along the whole of it: over a page, and over the strips,
 * where the room is for going between tabs. And how near a side of a page, as a share of it, a column or a row at that side
 */
const EDGE = { page: 28, strip: 3 };
const SPLIT_SHARE = 0.25;
/** How wide a line is drawn under the pointer, and how far around it the pointer is still on it: as in the styles */
/** The arrows of folding and of opening: towards where a part goes, and back */
const FOLD_ICONS: Record<Direction, [IconName, IconName]> = { left: ['foldLeft', 'foldRight'], right: ['foldRight', 'foldLeft'], up: ['up', 'down'], down: ['down', 'up'] };
const LINE = { width: 3, around: 4 };

export function createDock(root: HTMLElement, element: HTMLElement, texts: Texts, events: DockEvents): Dock {
	const names = areaNames(texts);
	const makeArea = (area: AreaName): HTMLElement => make('section', 'tabbydock-area tabbydock-area--' + area, { 'aria-label': names[area] });
	const main = makeArea('main');
	/** The way out of the main area with no tab in it */
	const closeMain = iconButton('close', texts.closeArea, () => events.onCloseMain());
	closeMain.classList.add('tabbydock-close-area');
	/** The areas at the sides, each with the line between it and what is inside it, by keyOf() */
	const sides = new Map<string, { element: HTMLElement; line: Line }>();
	/** The id of an area that is gone may be given to the next one, at another side */
	const keyOf = ({ id, side }: Pick<Side, 'id' | 'side'>): string => side + id;
	/** The parts that are divided, by their ids */
	const groups = new Map<number, HTMLElement>();
	const panes = new Map<number, PanePart>();
	/** The line before each part, by its id */
	const lines = new Map<number, Line>();
	const tabs = new Map<string, TabPart>();
	let layout: Layout | null = null;
	let folds: Folds | null = null;

	function makeSideLine(id: number, side: SideName): Line {
		const lengthOf = (measured: HTMLElement): number => isBeside(side) ? measured.offsetWidth : measured.offsetHeight;
		return makeLine(isBeside(side) ? 'column' : 'row', side === 'left' || side === 'top' ? 1 : -1, texts[LINE_TEXTS[side]], {
			measure() {
				const size = lengthOf(sides.get(keyOf({ id, side }))!.element);
				// What it grows by, the main area gives, or the one that has its room
				const filler = folds!.filler;
				const giver = filler && isBeside(filler.side) === isBeside(side) ? sides.get(keyOf(filler))!.element : main;
				return { size, least: SIDES[side].least, most: size + lengthOf(giver) - (isBeside(side) ? LEAST.mainWidth : LEAST.mainHeight) };
			},
			onSize: size => events.onAreaSize(id, size),
			onReset: () => events.onAreaSize(id, SIDES[side].usual),
		});
	}

	const dragging = createDragging(root, {
		isAllowed: events.canDrag,
		titleOf: tab => events.getTab(tab).title,
		landingAt,
		onDrop: events.onMove,
	});

	// The slots move and grow with the shell and with one another: the frames follow
	const observer = new ResizeObserver(place);
	// The tab shown stays whole in its strip, when either changes its size: a longer title, a narrower column
	const revealing = new ResizeObserver(entries => {
		for (const { target } of entries)
			reveal(target.closest('.tabbydock-tabs')?.querySelector('.tabbydock-tab.is-shown'));
	});
	const reveal = (tab: Element | null | undefined): void => tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	observer.observe(element);

	function render(next: Layout): void {
		layout = next;
		const { parts: folded } = folds = foldsOf(next);
		const drawn = new Set<HTMLElement>();
		const drawnTabs = new Set<string>();
		const renderArea = (area: AreaName, target: HTMLElement, columns: Part[]): void => {
			const drawPane = (id: number, pane: Pane | null, end: HTMLElement | null): HTMLElement => {
				pane?.tabs.forEach(tab => drawnTabs.add(tab));
				const part = panes.get(id) ?? makePane(id);
				part.area = area;
				drawn.add(part.element);
				renderPane(part, pane, next, end);
				return part.element;
			};
			/** [end]: what stands at the end of the strip in the upper right corner */
			const drawParts = (into: HTMLElement, parts: Part[], way: Way, end: HTMLElement | null): void => {
				const isThin = (part: Part): boolean => folded.has(part.id) && wayOf(folded.get(part.id)!) === way;
				const whole = parts.reduce((sum, part) => isThin(part) ? sum : sum + part.size, 0);
				arrange(into, parts.flatMap((part, index) => {
					const own = index === (way === 'columns' ? parts.length - 1 : 0) ? end : null;
					const divided = partsOf(part);
					let element: HTMLElement;
					if (divided) {
						element = groups.get(part.id) ?? make('div', '');
						groups.set(part.id, element);
						drawn.add(element);
						element.className = 'tabbydock-' + divided.way;
						drawParts(element, divided.parts, divided.way, own);
					}
					else
						element = drawPane(part.id, part as Pane, own);
					// Shares that add up to less than 1 would not fill the room: they are made to add up to 100
					element.style.flex = isThin(part) ? 'none' : part.size * 100 / whole + ' 1 0';
					if (index === 0)
						return [element];
					const line = lineBefore(part.id, way);
					line.setWorking(!folded.has(part.id) && !folded.has(parts[index - 1]!.id));
					drawn.add(line);
					return [line, element];
				}));
			};
			const isHome = area === 'main' || columns === next.sides.findLast(each => each.side === area)?.columns;
			const end = isHome ? events.endButton(area) : null;
			if (columns.length)
				drawParts(target, columns, 'columns', end);
			else
				arrange(target, [drawPane(NO_PANE, null, end)]);
		};
		renderArea('main', main, next.main.columns);
		for (const area of next.sides) {
			const { id, side, columns } = area;
			if (!sides.has(keyOf(area)))
				sides.set(keyOf(area), { element: makeArea(side), line: makeSideLine(id, side) });
			renderArea(side, sides.get(keyOf(area))!.element, columns);
		}
		arrangeAreas(next);
		for (const key of sides.keys())
			if (!next.sides.some(area => keyOf(area) === key))
				sides.delete(key);

		for (const [id, part] of panes)
			if (!drawn.has(part.element)) {
				observer.unobserve(part.slot);
				revealing.unobserve(part.list);
				panes.delete(id);
			}
		for (const made of [groups, lines])
			for (const [id, part] of made)
				if (!drawn.has(part))
					made.delete(id);
		for (const tab of tabs.keys())
			if (!drawnTabs.has(tab))
				tabs.delete(tab);
		place();
	}

	/**
	 * The areas and their lines, in a grid with two tracks for each area at a side, its own and its line's. From the
	 * outermost in, each takes a side of what those before it left, and the main area has what is left by all. Only what
	 * the grid says changes: an element moved in the document would lose the focus.
	 */
	function arrangeAreas(next: Layout): void {
		const isNarrow = root.classList.contains('is-narrow');
		const { filler, sides: foldedSides, main: foldedMain } = folds!;
		const template = (start: SideName, least: number, end: SideName): string => {
			const way = isBeside(start) ? 'columns' : 'rows';
			const isThin = (fold: Direction | null | undefined): boolean => fold != null && wayOf(fold) === way;
			const rest = `minmax(${least}px, 1fr)`;
			const tracksOf = (area: Side): string[] => [area === filler ? rest : isThin(foldedSides.get(area.id)) ? 'auto' : `minmax(0, ${area.size}px)`, 'auto'];
			return [...sidesAt(next, start).flatMap(tracksOf), isThin(foldedMain) ? 'auto' : rest, ...sidesAt(next, end).flatMap(area => tracksOf(area).reverse())].join(' ');
		};
		element.style.gridTemplate = isNarrow ? '' : template('top', LEAST.mainHeight, 'bottom') + ' / ' + template('left', LEAST.mainWidth, 'right');

		/** What is left, by the numbers of the grid's lines */
		const countOf = (...names: SideName[]): number => next.sides.filter(area => names.includes(area.side)).length;
		const rest = { top: 1, left: 1, bottom: 2 + 2 * countOf('top', 'bottom'), right: 2 + 2 * countOf('left', 'right') };
		const put = (part: HTMLElement, box: Partial<typeof rest>): void => {
			const { top, left, bottom, right } = { ...rest, ...box };
			part.style.gridArea = [top, left, bottom, right].join(' / ');
		};
		for (const each of next.sides) {
			const { side } = each;
			const { element: area, line } = sides.get(keyOf(each))!;
			const [inwards, opposite] = side === 'left' ? [1, 'right'] as const : side === 'top' ? [1, 'bottom'] as const : side === 'right' ? [-1, 'left'] as const : [-1, 'top'] as const;
			for (const part of [area, line]) {
				put(part, { [opposite]: rest[side] + inwards });
				rest[side] += inwards;
			}
		}
		put(main, {});

		const partsOf = (side: SideName): HTMLElement[] => sidesAt(next, side).flatMap(area => {
			const { element: part, line } = sides.get(keyOf(area))!;
			line.setWorking(area !== filler && !foldedSides.has(area.id));
			return side === 'left' || side === 'top' ? [part, line] : [line, part];
		});
		arrange(element, [...partsOf('left'), ...partsOf('top'), main, ...partsOf('right'), ...partsOf('bottom')]);
	}

	/** The line between a part and the one before it, which share between them the room they have */
	function lineBefore(id: number, way: Way): Line {
		const made = lines.get(id);
		if (made?.dataset.way === way)
			return made;
		const sizeOf = (part: Part): number => {
			const element = groups.get(part.id) ?? panes.get(part.id)!.element;
			return way === 'columns' ? element.offsetWidth : element.offsetHeight;
		};
		/** The two as they are now: how big the one before is, and both together, in pixels and as shares */
		const beside = (): { before: number; both: number; share: number } => {
			const { parts, index } = pathTo(layout!, id).at(-1)!;
			const [other, own] = [parts[index - 1]!, parts[index]!];
			return { before: sizeOf(other), both: sizeOf(other) + sizeOf(own), share: other.size + own.size };
		};
		const isColumns = way === 'columns';
		const line = makeLine(isColumns ? 'column' : 'row', 1, isColumns ? texts.resizeColumns : texts.resizeRows, {
			measure() {
				const { before, both } = beside();
				return { size: before, least: Math.min(LEAST[way], both / 2), most: Math.max(both - LEAST[way], both / 2) };
			},
			onSize(size) {
				const { both, share } = beside();
				events.onSizes(id, share * size / both, share * (1 - size / both));
			},
			onReset() {
				const { share } = beside();
				events.onSizes(id, share / 2, share / 2);
			},
		});
		line.dataset.way = way;
		lines.set(id, line);
		return line;
	}

	function makePane(id: number): PanePart {
		const step = (by: -1 | 1) => () => {
			if (part.pane)
				events.onStep(part.pane.shown, by);
		};
		const part: PanePart = {
			element: make('div', 'tabbydock-pane'),
			strip: make('div', 'tabbydock-strip'),
			list: make('div', 'tabbydock-tabs', { role: 'tablist', 'aria-label': texts.tabs }),
			slot: make('div', 'tabbydock-slot'),
			back: iconButton('back', texts.actions.back, step(-1)),
			forward: iconButton('forward', texts.actions.forward, step(1)),
			more: iconButton('more', texts.more, button => events.onMenu(part.pane!.shown, button)),
			plus: iconButton('plus', texts.actions.newTab, button => events.onNewTab(part.pane?.id ?? null, part.area, button)),
			fold: make('button', 'tabbydock-button tabbydock-fold', { type: 'button' }),
			foldIcon: null,
			area: 'main',
			pane: null,
		};
		part.more.setAttribute('aria-haspopup', 'menu');
		part.fold.addEventListener('click', () => part.pane!.folded ? events.onUnfold(part.pane!.shown) : events.onFold(part.pane!.id));
		part.element.append(part.strip, part.slot);
		part.list.addEventListener('keydown', event => onStripKey(event, part));
		panes.set(id, part);
		observer.observe(part.slot);
		revealing.observe(part.list);
		return part;
	}

	function renderPane(part: PanePart, pane: Pane | null, next: Layout, end: HTMLElement | null): void {
		part.pane = pane;
		part.element.classList.toggle('is-main', next.mainPane === pane?.id);
		part.element.classList.toggle('is-focused', next.focusedPane === pane?.id);
		const towards = pane && !root.classList.contains('is-narrow') ? foldTowards(next, pane.id) : null;
		const isFolded = pane?.folded === true;
		// Folded to a side there is only room for the tabs, one under another
		const isUpright = isFolded && towards !== null && wayOf(towards) === 'columns';
		part.element.classList.toggle('is-folded', isFolded);
		part.element.classList.toggle('is-upright', isUpright);
		part.list.setAttribute('aria-orientation', isUpright ? 'vertical' : 'horizontal');
		if (towards)
			renderFold(part, FOLD_ICONS[towards][isFolded ? 1 : 0], isFolded);
		const fold = towards ? [part.fold] : [];
		arrange(part.strip, isUpright ? [...fold, part.list, ...(end ? [end] : [])]
			: [part.back, part.forward, part.list, part.plus, ...(pane ? [part.more] : next.sides.length ? [closeMain] : []), ...fold, ...(end ? [end] : [])]);
		const shown = pane && events.getTab(pane.shown);
		part.back.disabled = !shown?.canGoBack;
		part.forward.disabled = !shown?.canGoForward;
		arrange(part.list, (pane?.tabs ?? []).map(tab => renderTab(tab, tab === pane!.shown)));
		part.list.hidden = !pane;
	}

	function renderFold(part: PanePart, drawn: IconName, isFolded: boolean): void {
		const { fold } = part;
		const label = isFolded ? texts.unfoldPart : texts.actions.fold;
		fold.title = label;
		fold.setAttribute('aria-label', label);
		fold.setAttribute('aria-expanded', String(!isFolded));
		if (part.foldIcon !== drawn)
			fold.replaceChildren(icon(drawn));
		part.foldIcon = drawn;
	}

	function renderTab(tab: string, isShown: boolean): HTMLElement {
		const part = tabs.get(tab) ?? makeTabPart(tab);
		const view = events.getTab(tab);
		const wasShown = part.button.getAttribute('aria-selected') === 'true';
		setText(part.title, view.title);
		setText(part.badge, view.badge ?? '');
		part.mark.set(view.attention);
		setText(part.unsaved, (view.isUnsaved ? ' (' + texts.unsaved + ')' : '') + (view.isStale ? ' (' + texts.stale + ')' : ''));
		if (part.iconName !== view.icon) {
			part.iconName = view.icon;
			const drawn = view.icon === null ? null : events.drawIcon(view.icon);
			part.icon.replaceChildren(...drawn ? [drawn] : []);
		}
		// In place of an icon, for a tab that has none and is seen by it alone
		part.icon.dataset.letter = [...view.title][0] ?? '';
		part.element.title = view.isStale ? view.title + ' (' + texts.stale + ')' : view.title;
		part.element.classList.toggle('is-shown', isShown);
		part.element.classList.toggle('is-loading', view.isLoading);
		part.element.classList.toggle('is-asleep', view.isAsleep);
		part.element.classList.toggle('is-unsaved', view.isUnsaved);
		part.element.classList.toggle('is-stale', view.isStale);
		part.element.classList.toggle('is-reusable', view.isReusable);
		part.button.setAttribute('aria-selected', String(isShown));
		// One stop for the Tab key in each strip; the arrows go along it
		part.button.tabIndex = isShown ? 0 : -1;
		if (isShown && !wasShown)
			requestAnimationFrame(() => reveal(part.element));
		return part.element;
	}

	function makeTabPart(tab: string): TabPart {
		const element = make('div', 'tabbydock-tab', { role: 'presentation' });
		const button = make('button', 'tabbydock-tab-button', { type: 'button', role: 'tab', id: tabElementId(tab), 'aria-controls': panelElementId(tab), 'aria-keyshortcuts': 'Delete' });
		const part: TabPart = {
			element,
			button,
			icon: make('span', 'tabbydock-tab-icon', { 'aria-hidden': 'true' }),
			iconName: null,
			title: make('span', 'tabbydock-tab-title'),
			badge: make('span', 'tabbydock-badge'),
			mark: createMark(texts),
			unsaved: make('span', 'tabbydock-hidden'),
		};
		button.append(part.icon, part.title, part.badge, ...part.mark.elements, part.unsaved);
		const wasDragged = dragging.attach(button, tab);
		button.addEventListener('click', () => {
			// The end of a drag is a click for the browser
			if (!wasDragged())
				events.onShow(tab);
		});
		// The pointer's way to close. The keyboard's and a screen reader's is the Delete key, on the tab itself: a list of
		// tabs may hold nothing but tabs
		const close = make('button', 'tabbydock-tab-close', { type: 'button', title: texts.actions.closeTab, 'aria-hidden': 'true', tabindex: '-1' }, [icon('close')]);
		close.addEventListener('click', () => events.onClose(tab, false));
		element.append(button, close);
		element.addEventListener('auxclick', event => {
			if (event.button === 1) {
				event.preventDefault();
				events.onClose(tab, false);
			}
		});
		// The right button, a long press, and the keyboard's own menu key
		element.addEventListener('contextmenu', event => {
			event.preventDefault();
			events.onMenu(tab, event.button === 2 ? { x: event.clientX, y: event.clientY } : element);
		});
		revealing.observe(element);
		tabs.set(tab, part);
		return part;
	}

	function onStripKey(event: KeyboardEvent, part: PanePart): void {
		if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !part.pane)
			return;
		const order = part.pane.tabs;
		const index = order.findIndex(tab => tabs.get(tab)!.button === event.target);
		if (index < 0)
			return;
		const isUpright = part.element.classList.contains('is-upright');
		const next = {
			[isUpright ? 'ArrowUp' : 'ArrowLeft']: (index - 1 + order.length) % order.length,
			[isUpright ? 'ArrowDown' : 'ArrowRight']: (index + 1) % order.length,
			Home: 0,
			End: order.length - 1,
		}[event.key];
		if (next !== undefined)
			focusTab(order[next]!);
		else if (event.key === 'Delete')
			events.onClose(order[index]!, true);
		else
			return;
		event.preventDefault();
	}

	/** The gap at a point, by its line: between two parts, or between an area at a side and what is inside it */
	function gapAt(x: number, y: number): { target: Gap; isUpright: boolean; box: Landing['box'] } | null {
		const gaps = [
			...[...lines].map(([part, line]) => ({ line, isUpright: line.dataset.way === 'columns', target: { kind: 'before', part } as const })),
			...layout!.sides.map(area => ({ line: sides.get(keyOf(area))!.line, isUpright: isBeside(area.side), target: { kind: 'inside', area: area.id } as const })),
		];
		for (const { line, isUpright, target } of gaps) {
			const { left, top, right, bottom, width, height } = line.getBoundingClientRect();
			const { around, width: drawn } = LINE;
			// On a narrow screen there are none
			if (!line.isConnected || x < left - around || x >= right + around || y < top - around || y >= bottom + around)
				continue;
			const box = isUpright ? { left: left + (width - drawn) / 2, top, width: drawn, height } : { left, top: top + (height - drawn) / 2, width, height: drawn };
			return { target, isUpright, box };
		}
		return null;
	}

	/** The line along an edge of the shell: in the middle of the space there, or against the edge where there is none */
	function edgeLine(side: SideName, whole: DOMRect): Landing['box'] {
		const { paddingLeft, paddingTop, paddingRight, paddingBottom } = getComputedStyle(element);
		const space = { left: parseFloat(paddingLeft), top: parseFloat(paddingTop), right: parseFloat(paddingRight), bottom: parseFloat(paddingBottom) };
		const { width: drawn } = LINE;
		const inset = Math.max(0, (space[side] - drawn) / 2);
		const box = { left: whole.left + space.left, top: whole.top + space.top, width: whole.width - space.left - space.right, height: whole.height - space.top - space.bottom };
		if (isBeside(side))
			return { ...box, left: side === 'left' ? whole.left + inset : whole.right - inset - drawn, width: drawn };
		return { ...box, top: side === 'top' ? whole.top + inset : whole.bottom - inset - drawn, height: drawn };
	}

	/** Where [tab] would go if it were let go at a point: null where that would change nothing */
	function landingAt(tab: string, pointerX: number, pointerY: number): Landing | null {
		const isIn = (box: DOMRect): boolean => x >= box.left && x < box.right && y >= box.top && y < box.bottom;
		if (!layout)
			return null;
		const outside = events.landingOutside(tab, pointerX, pointerY);
		if (outside !== undefined)
			return outside;
		const whole = element.getBoundingClientRect();
		// Past the end of the browser's window is its end: a hand that goes there does not stop at the last pixel
		const [inX, inY] = [Math.max(0, Math.min(pointerX, window.innerWidth)), Math.max(0, Math.min(pointerY, window.innerHeight))];
		const distances = { left: inX - whole.left, top: inY - whole.top, right: whole.right - inX, bottom: whole.bottom - inY };
		const side = SIDE_NAMES.reduce((nearest, each) => distances[each] < distances[nearest] ? each : nearest);
		// The menu is no end of the shell, and is wide: what goes over it goes nowhere
		if (side === 'left' && distances.left < -EDGE.page)
			return null;
		const x = Math.max(whole.left, Math.min(inX, whole.right - 1));
		const y = Math.max(whole.top, Math.min(inY, whole.bottom - 1));

		const strip = [...panes.values()].find(part => isIn(part.strip.getBoundingClientRect()));
		const gap = gapAt(x, y);
		// The gap between two strips is part of the way from one to the other
		const isAmongStrips = strip !== undefined || (gap?.isUpright && [...panes.values()].some(part => {
			const { top, bottom } = part.strip.getBoundingClientRect();
			return y >= top && y < bottom;
		}));
		if (distances[side] < (isAmongStrips ? EDGE.strip : EDGE.page))
			return hasEdge(layout, tab, side) ? null : { target: { kind: 'edge', side }, box: edgeLine(side, whole), isBetween: true };
		if (gap)
			return hasGap(layout, tab, gap.target) ? null : { target: gap.target, box: gap.box, isBetween: true };

		if (strip?.pane) {
			const { pane } = strip;
			const boxes = pane.tabs.map(each => tabs.get(each)!.element.getBoundingClientRect());
			const isUpright = strip.element.classList.contains('is-upright');
			const index = boxes.filter(box => isUpright ? box.top + box.height / 2 < y : box.left + box.width / 2 < x).length;
			const current = pane.tabs.indexOf(tab);
			if (current >= 0 && (index === current || index === current + 1))
				return null;
			const target = { kind: 'strip', pane: pane.id, index } as const;
			if (isUpright)
				return { target, box: { left: boxes[0]!.left, top: (boxes[index]?.top ?? boxes.at(-1)!.bottom) - 1, width: boxes[0]!.width, height: 2 }, isBetween: true };
			const edge = boxes[index]?.left ?? boxes.at(-1)!.right;
			return { target, box: { left: edge - 1, top: boxes[0]!.top, width: 2, height: boxes[0]!.height }, isBetween: true };
		}

		for (const part of panes.values()) {
			const { pane } = part;
			const box = part.slot.getBoundingClientRect();
			if (part !== strip && !isIn(box))
				continue;
			// The main area with no tab in it, its strip as good as its middle
			if (!pane)
				return { target: { kind: 'area', area: 'main' }, box, isBetween: false };
			const shares = { left: (x - box.left) / box.width, top: (y - box.top) / box.height, right: (box.right - x) / box.width, bottom: (box.bottom - y) / box.height };
			const near = SIDE_NAMES.reduce((nearest, each) => shares[each] < shares[nearest] ? each : nearest);
			if (shares[near] >= SPLIT_SHARE)
				return pane.tabs.includes(tab) ? null : { target: { kind: 'strip', pane: pane.id, index: pane.tabs.length }, box, isBetween: false };
			if (isAlone(pane, tab))
				return null;
			const [width, height] = isBeside(near) ? [box.width / 2, box.height] : [box.width, box.height / 2];
			const [left, top] = [near === 'right' ? box.left + width : box.left, near === 'bottom' ? box.top + height : box.top];
			return { target: { kind: 'split', pane: pane.id, side: near }, box: { left, top, width, height }, isBetween: false };
		}
		return null;
	}

	function focusTab(tab: string): void {
		tabs.get(tab)?.button.focus();
	}

	function place(): void {
		const placements = new Map<string, Placement>();
		for (const { pane, slot } of panes.values())
			// A folded one has no place for its pages: they stay as big as they were, out of sight
			for (const tab of pane && !pane.folded ? pane.tabs : [])
				placements.set(tab, { slot, isShown: tab === pane!.shown });
		events.onPlace(placements);
	}

	return {
		render,
		focusTab,
		tabElement: tab => tabs.get(tab)?.element ?? null,
		cancelDrag: () => dragging.cancel(),
		destroy() {
			dragging.cancel();
			observer.disconnect();
			revealing.disconnect();
			element.replaceChildren();
		},
	};
}
