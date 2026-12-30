export type { Attention } from './attention.ts';
export type { DesktopColor } from './colors.ts';
export type { Desktop, Desktops } from './desktops.ts';
export type { Icons } from './elements.ts';
export type { AreaName, Layout } from './layout.ts';
export type { MenuSection, Screen } from './rail.ts';
export type { SavedLayout, SavedTab, SavedShell } from './saved.ts';
export { browserStorage, type LayoutStorage } from './storage.ts';
export {
	createTabbydock, type ChangeableOptions, type Command, type DesktopInfo, type OpenLayoutOptions, type OpenOptions, type SearchResult, type Tabbydock, type TabbydockOptions, type TabInfo, type ShellInfo,
} from './tabbydock.ts';
export { ENGLISH, type ActionName, type SomeTexts, type Texts } from './texts.ts';
