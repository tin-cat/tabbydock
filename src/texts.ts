/**
 * Every word the shell shows or says. An application gives its own, in its reader's language; these are the English
 * ones. A part in braces is replaced: `{tab}` by a tab's title.
 */

import type { AreaName } from './layout.ts';

/** What the shell can be asked to do, from its keys, its menus and its palette */
export const ACTION_NAMES = [
	'palette', 'shortcuts', 'newTab', 'closeTab', 'reopenTab', 'nextTab', 'previousTab', 'nextArea', 'previousArea', 'back', 'forward', 'reload', 'duplicate', 'tabMenu', 'moveAhead',
	'moveBack', 'moveLeft', 'moveRight', 'moveUp', 'moveDown', 'splitLeft', 'splitRight', 'splitTop', 'splitBottom', 'popOut', 'bringBack', 'foldRail', 'fold', 'unfold', 'layouts', 'resetLayout',
	'newDesktop', 'nextDesktop', 'previousDesktop', 'lastDesktop', 'moveToDesktop', 'renameDesktop', 'colorDesktop', 'closeDesktop', 'nextAttention',
] as const;
export type ActionName = typeof ACTION_NAMES[number];

export type ColorName = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple' | 'pink';

export interface Texts {
	/** The name of a tab whose page has none yet */
	untitled: string;
	/** The button of the main area while it has no tab, when there are others to have its place */
	closeArea: string;
	/** What the parts of the shell are called to a screen reader */
	tabs: string;
	menu: string;
	mainArea: string;
	leftArea: string;
	topArea: string;
	rightArea: string;
	bottomArea: string;
	resizeColumns: string;
	resizeRows: string;
	resizeLeft: string;
	resizeTop: string;
	resizeRight: string;
	resizeBottom: string;
	/** The button at the end of a strip */
	more: string;
	/** Added to the name of a tab with unsaved work, for a screen reader */
	unsaved: string;
	/** Added to the name of a tab whose page shows something that has changed since, and was not loaded again */
	stale: string;
	/** Added in the same way to what asks to be looked at. {count}: how many things wait there */
	attention: string;
	attentionCount: string;
	/** The list of the desktops, and what one with no name of its own is called. {number}: its number */
	desktops: string;
	desktopName: string;
	cancel: string;
	close: string;
	/** The button that opens a folded column or row */
	unfoldPart: string;
	unfoldRail: string;

	search: string;
	searchHint: string;
	searching: string;
	noResults: string;
	groupPage: string;
	groupTabs: string;
	groupScreens: string;
	groupLayouts: string;
	groupCommands: string;
	groupWindow: string;
	groupResults: string;

	layoutName: string;
	saveLayout: string;
	/** {name}: the layout */
	openLayout: string;
	openLayoutApart: string;
	removeLayout: string;
	noLayouts: string;
	saveFailed: string;

	/** {tab}: the tab */
	closeUnsaved: string;
	closeUnsavedText: string;
	closeUnsavedYes: string;
	/** {desktop}: the desktop; {count}: how many tabs it has */
	closeDesktop: string;
	closeDesktopText: string;
	closeDesktopUnsaved: string;
	closeDesktopYes: string;
	nameDesktop: string;
	nameDesktopYes: string;
	popOutUnsaved: string;
	popOutUnsavedText: string;
	popOutUnsavedYes: string;
	popOutBlocked: string;
	/** Tabs cannot be brought back: the main window was closed */
	mainGone: string;

	/** Said to a screen reader. {tab}: the tab; {area}: one of the areas above, or a desktop */
	saidMoved: string;
	saidClosed: string;
	saidOpened: string;
	saidSplit: string;
	saidSplitRow: string;
	saidSaved: string;
	saidAttention: string;
	/** {desktop}: the one that is now on the screen */
	saidDesktop: string;

	/** The shortcuts that are not an action of the shell */
	keyAlongTabs: string;
	keyCloseFocused: string;
	keyResize: string;

	/** The colours a desktop can be given, when the application offers no others; and that it has none */
	colors: Record<ColorName, string>;
	noColor: string;

	actions: Record<ActionName, string>;
}

/** The words an application gives: any of them */
export type SomeTexts = Partial<Omit<Texts, 'actions' | 'colors'>> & { actions?: Partial<Texts['actions']>; colors?: Partial<Texts['colors']> };

export const ENGLISH: Texts = {
	untitled: 'Untitled',
	closeArea: 'Close this area',
	tabs: 'Tabs',
	menu: 'Menu',
	mainArea: 'Main area',
	leftArea: 'Left area',
	topArea: 'Top area',
	rightArea: 'Right area',
	bottomArea: 'Bottom area',
	resizeColumns: 'Width of the columns',
	resizeRows: 'Height of the rows',
	resizeLeft: 'Width of the left area',
	resizeTop: 'Height of the top area',
	resizeRight: 'Width of the right area',
	resizeBottom: 'Height of the bottom area',
	more: 'More about this tab',
	unsaved: 'unsaved work',
	stale: 'out of date',
	attention: 'needs attention',
	attentionCount: 'needs attention: {count}',
	desktops: 'Desktops',
	desktopName: 'Desktop {number}',
	cancel: 'Cancel',
	close: 'Close',
	unfoldPart: 'Open this part',
	unfoldRail: 'Open the menu',

	search: 'Search',
	searchHint: 'Search tabs, screens and commands',
	searching: 'Searching',
	noResults: 'Nothing found',
	groupPage: 'This page',
	groupTabs: 'Open tabs',
	groupScreens: 'Screens',
	groupLayouts: 'Saved layouts',
	groupCommands: 'Commands',
	groupWindow: 'Window',
	groupResults: 'Results',

	layoutName: 'Name for the tabs as they are now',
	saveLayout: 'Save',
	openLayout: 'Open the layout {name}',
	openLayoutApart: 'Open the layout {name} in a new desktop',
	removeLayout: 'Delete the layout {name}',
	noLayouts: 'No layout is saved yet',
	saveFailed: 'The layout could not be saved or read. Try again in a moment.',

	closeUnsaved: 'Close {tab}?',
	closeUnsavedText: 'It has unsaved work, which will be lost.',
	closeUnsavedYes: 'Close and lose it',
	closeDesktop: 'Close {desktop}?',
	closeDesktopText: 'Its tabs are closed with it: {count}.',
	closeDesktopUnsaved: 'Its tabs are closed with it: {count}. There is unsaved work in them, which will be lost.',
	closeDesktopYes: 'Close it',
	nameDesktop: 'Name of the desktop',
	nameDesktopYes: 'Rename',
	popOutUnsaved: 'Move {tab} to another window?',
	popOutUnsavedText: 'Its page has to load again there, and it has unsaved work, which will be lost.',
	popOutUnsavedYes: 'Move and lose it',
	popOutBlocked: 'The browser did not let a window open. Allow this site to open them and try again.',
	mainGone: 'The main window is closed. This one goes on working by itself.',

	saidMoved: '{tab} moved to: {area}',
	saidClosed: '{tab} closed',
	saidOpened: '{tab} opened behind',
	saidSplit: '{tab} moved to a column of its own',
	saidSplitRow: '{tab} moved to a row of its own',
	saidSaved: 'Layout {name} saved',
	saidAttention: '{tab} needs attention',
	saidDesktop: '{desktop} is on the screen',

	keyAlongTabs: 'Go along a strip of tabs',
	keyCloseFocused: 'Close the tab with the focus',
	keyResize: 'Move the line with the focus',
	colors: { red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', teal: 'Teal', blue: 'Blue', purple: 'Purple', pink: 'Pink' },
	noColor: 'No colour of its own',

	actions: {
		palette: 'Search',
		shortcuts: 'Keyboard shortcuts',
		newTab: 'New tab',
		closeTab: 'Close tab',
		reopenTab: 'Reopen the last closed tab',
		nextTab: 'Next tab',
		previousTab: 'Previous tab',
		nextArea: 'Next column, row or area',
		previousArea: 'Previous column, row or area',
		back: 'Back',
		forward: 'Forward',
		reload: 'Reload',
		duplicate: 'Duplicate',
		tabMenu: 'Menu of the tab',
		moveAhead: 'Move ahead in its strip',
		moveBack: 'Move back in its strip',
		moveLeft: 'Move left',
		moveRight: 'Move right',
		moveUp: 'Move up',
		moveDown: 'Move down',
		splitLeft: 'New column on the left',
		splitRight: 'New column on the right',
		splitTop: 'New row above',
		splitBottom: 'New row below',
		popOut: 'Move to its own window',
		bringBack: 'Bring back to the main window',
		foldRail: 'Fold or open the menu',
		fold: 'Fold this part',
		unfold: 'Open every folded part',
		layouts: 'Saved layouts',
		resetLayout: 'Put every tab in one strip',
		newDesktop: 'New desktop',
		nextDesktop: 'Next desktop',
		previousDesktop: 'Previous desktop',
		lastDesktop: 'Back to the last desktop',
		moveToDesktop: 'Move to another desktop',
		renameDesktop: 'Rename this desktop',
		colorDesktop: 'Colour of this desktop',
		closeDesktop: 'Close this desktop',
		nextAttention: 'Go to the next tab that needs attention',
	},
};

export function completeTexts(some: SomeTexts = {}): Texts {
	return { ...ENGLISH, ...some, actions: { ...ENGLISH.actions, ...some.actions }, colors: { ...ENGLISH.colors, ...some.colors } };
}

/** What each area is called */
export const areaNames = (texts: Texts): Record<AreaName, string> => ({ left: texts.leftArea, top: texts.topArea, main: texts.mainArea, right: texts.rightArea, bottom: texts.bottomArea });

/** [text] with its parts in braces replaced */
export function fill(text: string, parts: Record<string, string>): string {
	return text.replace(/\{(\w+)\}/g, (whole, name: string) => parts[name] ?? whole);
}
