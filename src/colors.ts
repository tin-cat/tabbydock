/** The colours a desktop can be given */
import type { ColorName, Texts } from './texts.ts';

/** One the application offers */
export interface DesktopColor {
	/** What is kept with the desktop, and told to the application: small letters, digits and hyphens */
	id: string;
	/** What it is called, in the reader's language */
	name: string;
	/** Any colour of CSS, such as `light-dark(#1d63cf, #85b4ff)` */
	color: string;
	/** What is written on it; as on the shell's accent when not given */
	text?: string;
}

const USUAL: Record<ColorName, [string, string]> = {
	red: ['#c62f3b', '#ff8a8f'],
	orange: ['#b35300', '#ffa963'],
	yellow: ['#8a6500', '#ecc24a'],
	green: ['#1f7a3f', '#74d492'],
	teal: ['#0b7480', '#5fd0dc'],
	blue: ['#1d63cf', '#85b4ff'],
	purple: ['#7a48c8', '#c3a2ff'],
	pink: ['#bf2f7d', '#ff93c8'],
};

/** Those offered when the application gives none */
export const usualColors = (texts: Texts): DesktopColor[] =>
	Object.entries(USUAL).map(([id, [light, dark]]) => ({ id, name: texts.colors[id as ColorName], color: `light-dark(${light}, ${dark})`, text: 'light-dark(#fff, #16131f)' }));

/** Whether something read back can be the id of one. Whether there is one of that id is seen when it is drawn */
export const isColorId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value);
