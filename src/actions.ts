/** What the shell can be asked to do, in one list: its keys, its menus and its palette are drawn from it */
import type { IconName } from './elements.ts';
import { comboKeys, matchesCombo, parseCombo, type Combo, type KeyPress } from './keys.ts';
import { allPanes, canFold, findTab, focusedTab, foldPane, mainTab, moveTowards, panesOnScreen, resetLayout, unfoldAll, type Direction, type Layout, type MoveTarget, type SideName } from './layout.ts';
import { canStep, type Tab } from './tabs.ts';
import { ACTION_NAMES, type ActionName, type Texts } from './texts.ts';

/** The keys of each action when the application gives no others. What the notation means is in keys.ts */
export const SHORTCUTS: Partial<Record<ActionName, string>> = {
	palette: 'Mod+K',
	shortcuts: 'Mod+/',
	newTab: 'Own+T',
	closeTab: 'Own+W',
	reopenTab: 'Own+Shift+T',
	nextTab: 'Own+Period',
	previousTab: 'Own+Comma',
	moveAhead: 'Own+Shift+Period',
	moveBack: 'Own+Shift+Comma',
	nextArea: 'F6',
	previousArea: 'Shift+F6',
	tabMenu: 'Own+M',
	moveLeft: 'Own+Shift+ArrowLeft',
	moveRight: 'Own+Shift+ArrowRight',
	moveUp: 'Own+Shift+ArrowUp',
	moveDown: 'Own+Shift+ArrowDown',
	splitRight: 'Own+S',
	popOut: 'Own+O',
	bringBack: 'Own+O',
	foldRail: 'Own+B',
	fold: 'Own+J',
	unfold: 'Own+Shift+J',
	layouts: 'Own+L',
	newDesktop: 'Own+Shift+D',
	nextDesktop: 'Own+G',
	previousDesktop: 'Own+Shift+G',
	lastDesktop: 'Own+Shift+L',
	moveToDesktop: 'Own+Shift+M',
	nextAttention: 'Own+Shift+A',
};
/** The browser's own keys for back and forward, which then move the tab */
const STEPS = { other: { back: 'Alt+ArrowLeft', forward: 'Alt+ArrowRight' }, mac: { back: 'Meta+BracketLeft', forward: 'Meta+BracketRight' } };

/** What the actions work on */
export interface ActionShell {
	layout(): Layout;
	shownLayout(): Layout;
	tab(id: string): Tab;
	hasRail(): boolean;
	hasStorage(): boolean;
	hasClosed(): boolean;
	isOpened: boolean;
	isNarrow(): boolean;
	isRailFocused(): boolean;
	openPalette(): void;
	openShortcuts(): void;
	openLayouts(): void;
	openTabMenu(tab: string): void;
	newTab(): void;
	close(tab: string): void;
	reopen(): void;
	show(tab: string): void;
	step(tab: string, by: -1 | 1): void;
	reload(tab: string): void;
	duplicate(tab: string): void;
	move(tab: string, target: MoveTarget): void;
	moveAlong(tab: string, by: -1 | 1): void;
	popOut(tab: string): void;
	bringBack(): void;
	/** Whether there is more than one desktop */
	hasDesktops(): boolean;
	newDesktop(): void;
	/** The desktop [by] places from the one on the screen, round the ends */
	stepDesktop(by: -1 | 1): void;
	/** The one that was on the screen before this one, null when there was none */
	lastDesktop(): number | null;
	switchTo(desktop: number): void;
	openDesktopsFor(tab: string): void;
	renameDesktop(): void;
	/** Whether there are colours to give one */
	hasColors(): boolean;
	colorDesktop(): void;
	closeDesktop(): void;
	/** The tab after the one worked in, in any desktop, that asks to be looked at */
	nextAttention(): string | null;
	focusRail(): void;
	foldRail(): void;
	change(layout: Layout): void;
}

export interface Action {
	name: ActionName;
	title: string;
	icon: IconName | null;
	keys: readonly string[] | null;
	run(): void;
}

export interface Actions {
	/** Every action this shell may have, whether it can be done now or not */
	all(): Action[];
	/** Those that can be done now */
	available(): Action[];
	/** An action done to [tab] instead of the one worked in; null when it cannot be done */
	forTab(name: ActionName, tab: string): Action | null;
	run(name: ActionName): void;
	/** Does what the keys pressed ask for, of the shell or of the application; false when they ask for nothing */
	press(event: KeyPress): boolean;
	keysOf(name: ActionName): readonly string[] | null;
	keysOfShortcut(shortcut: string | undefined): string[] | null;
}

export function createActions({ texts, isMac, shortcuts, commands, shell: on }: {
	texts: Texts;
	isMac: boolean;
	shortcuts: Partial<Record<ActionName, string | null>>;
	commands: { shortcut?: string; run(): void }[];
	shell: ActionShell;
}): Actions {
	const written = { ...SHORTCUTS, ...(isMac ? STEPS.mac : STEPS.other), ...shortcuts };
	const combos = new Map<ActionName, Combo>();
	for (const name of ACTION_NAMES) {
		const shortcut = written[name];
		if (shortcut)
			combos.set(name, parseCombo(shortcut, isMac));
	}
	const commandCombos = commands.flatMap(command => command.shortcut ? [{ combo: parseCombo(command.shortcut, isMac), command }] : []);

	/** The next tab of the strip, round its ends */
	const beside = (tab: string, by: -1 | 1): (() => void) | null => {
		const order = findTab(on.shownLayout(), tab)?.pane.tabs ?? [];
		return order.length < 2 ? null : () => on.show(order.at((order.indexOf(tab) + by) % order.length)!);
	};
	const along = (tab: string, by: -1 | 1): (() => void) | null => {
		const order = findTab(on.layout(), tab)?.pane.tabs ?? [];
		return order[order.indexOf(tab) + by] === undefined ? null : () => on.moveAlong(tab, by);
	};
	const towards = (tab: string, direction: Direction): (() => void) | null => {
		const target = on.isNarrow() ? null : moveTowards(on.layout(), tab, direction);
		return target && (() => on.move(tab, target));
	};
	const split = (tab: string, side: SideName): (() => void) | null => {
		const pane = findTab(on.layout(), tab)?.pane;
		// Alone in its place, it would stay where it is
		return !pane || pane.tabs.length < 2 || on.isNarrow() ? null : () => on.move(tab, { kind: 'split', pane: pane.id, side });
	};
	/** The rail and the panes on screen, one after the other */
	const toArea = (by: -1 | 1): (() => void) | null => {
		const panes = panesOnScreen(on.layout());
		const stops = [...(on.hasRail() ? [null] : []), ...panes];
		if (stops.length < 2)
			return null;
		return () => {
			const now = on.isRailFocused() ? 0 : stops.findIndex(stop => stop?.id === on.layout().focusedPane);
			const next = stops.at((now + by) % stops.length);
			if (next)
				on.show(next.shown);
			else
				on.focusRail();
		};
	};

	type Doing = (() => void) | null;
	const ofTab = (get: (tab: string) => Doing) => (tab: string | null): Doing => tab === null ? null : get(tab);
	/** For each action, what it does now to the tab it is asked of, null when it can do nothing; and its icon */
	const list: Record<ActionName, { icon?: IconName; get(tab: string | null): Doing; isNever?: boolean }> = {
		palette: { icon: 'search', get: () => on.openPalette },
		shortcuts: { icon: 'keyboard', get: () => on.openShortcuts },
		newTab: { icon: 'plus', get: () => on.newTab },
		closeTab: { icon: 'close', get: ofTab(tab => () => on.close(tab)) },
		reopenTab: { get: () => on.hasClosed() ? on.reopen : null },
		nextTab: { get: ofTab(tab => beside(tab, 1)) },
		previousTab: { get: ofTab(tab => beside(tab, -1)) },
		nextArea: { get: () => toArea(1) },
		previousArea: { get: () => toArea(-1) },
		back: { icon: 'back', get: ofTab(tab => canStep(on.tab(tab), -1) ? () => on.step(tab, -1) : null) },
		forward: { icon: 'forward', get: ofTab(tab => canStep(on.tab(tab), 1) ? () => on.step(tab, 1) : null) },
		reload: { icon: 'reload', get: ofTab(tab => () => on.reload(tab)) },
		duplicate: { get: ofTab(tab => () => on.duplicate(tab)) },
		tabMenu: { get: ofTab(tab => () => on.openTabMenu(tab)) },
		moveAhead: { get: ofTab(tab => along(tab, 1)) },
		moveBack: { get: ofTab(tab => along(tab, -1)) },
		moveLeft: { icon: 'back', get: ofTab(tab => towards(tab, 'left')) },
		moveRight: { icon: 'forward', get: ofTab(tab => towards(tab, 'right')) },
		moveUp: { icon: 'up', get: ofTab(tab => towards(tab, 'up')) },
		moveDown: { icon: 'down', get: ofTab(tab => towards(tab, 'down')) },
		splitLeft: { icon: 'left', get: ofTab(tab => split(tab, 'left')) },
		splitRight: { icon: 'right', get: ofTab(tab => split(tab, 'right')) },
		splitTop: { icon: 'top', get: ofTab(tab => split(tab, 'top')) },
		splitBottom: { icon: 'bottom', get: ofTab(tab => split(tab, 'bottom')) },
		popOut: { icon: 'popOut', isNever: on.isOpened, get: ofTab(tab => on.isNarrow() ? null : () => on.popOut(tab)) },
		bringBack: { icon: 'bringBack', isNever: !on.isOpened, get: () => on.bringBack },
		foldRail: { icon: 'menu', get: () => on.hasRail() ? on.foldRail : null },
		fold: {
			get: ofTab(tab => {
				const pane = findTab(on.layout(), tab)?.pane;
				return !pane || pane.folded || on.isNarrow() || !canFold(on.layout(), pane.id) ? null : () => on.change(foldPane(on.layout(), pane.id));
			}),
		},
		unfold: { get: () => allPanes(on.layout()).some(pane => pane.folded) && !on.isNarrow() ? () => on.change(unfoldAll(on.layout())) : null },
		layouts: { icon: 'layouts', get: () => on.hasStorage() ? on.openLayouts : null },
		resetLayout: { get: () => allPanes(on.layout()).length > 1 && !on.isNarrow() ? () => on.change(resetLayout(on.layout())) : null },
		newDesktop: { icon: 'newDesktop', isNever: on.isOpened, get: () => on.newDesktop },
		nextDesktop: { isNever: on.isOpened, get: () => on.hasDesktops() ? () => on.stepDesktop(1) : null },
		previousDesktop: { isNever: on.isOpened, get: () => on.hasDesktops() ? () => on.stepDesktop(-1) : null },
		lastDesktop: {
			isNever: on.isOpened,
			get() {
				const last = on.lastDesktop();
				return last === null ? null : () => on.switchTo(last);
			},
		},
		moveToDesktop: { icon: 'desktops', isNever: on.isOpened, get: ofTab(tab => () => on.openDesktopsFor(tab)) },
		renameDesktop: { icon: 'rename', isNever: on.isOpened, get: () => on.hasDesktops() ? on.renameDesktop : null },
		colorDesktop: { icon: 'color', isNever: on.isOpened, get: () => on.hasDesktops() && on.hasColors() ? on.colorDesktop : null },
		closeDesktop: { icon: 'remove', isNever: on.isOpened, get: () => on.hasDesktops() ? on.closeDesktop : null },
		nextAttention: {
			get() {
				const tab = on.nextAttention();
				return tab === null ? null : () => on.show(tab);
			},
		},
	};

	const keysOf = (name: ActionName): readonly string[] | null => {
		const combo = combos.get(name);
		return combo ? comboKeys(combo, isMac) : null;
	};
	const make = (name: ActionName, run: () => void): Action => ({ name, title: texts.actions[name], icon: list[name].icon ?? null, keys: keysOf(name), run });
	const names = ACTION_NAMES.filter(name => !list[name].isNever);
	const doing = (name: ActionName): (() => void) | null => list[name].get(focusedTab(on.layout()) ?? mainTab(on.layout()));

	return {
		all: () => names.map(name => make(name, () => doing(name)?.())),
		available: () => names.flatMap(name => {
			const run = doing(name);
			return run ? [make(name, run)] : [];
		}),
		forTab(name, tab) {
			const run = list[name].isNever ? null : list[name].get(tab);
			return run && make(name, run);
		},
		run: name => doing(name)?.(),
		press(event) {
			const name = names.find(each => combos.has(each) && matchesCombo(combos.get(each)!, event));
			const command = name ? undefined : commandCombos.find(({ combo }) => matchesCombo(combo, event))?.command;
			if (name)
				doing(name)?.();
			else
				command?.run();
			return name !== undefined || command !== undefined;
		},
		keysOf,
		keysOfShortcut: shortcut => shortcut ? comboKeys(parseCombo(shortcut, isMac), isMac) : null,
	};
}
