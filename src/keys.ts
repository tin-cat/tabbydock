/**
 * Shortcuts, written as `Mod+K` or `Own+Shift+T`.
 *
 * - `Mod` is Ctrl, and Cmd on a Mac: for what every program calls the same.
 * - `Own` is Alt, and Ctrl on a Mac: for what is the shell's own. On a Mac, Alt (Option) writes characters.
 * - `Ctrl`, `Alt`, `Shift` and `Meta` are the keys themselves.
 * - The last part is a letter, a digit or a sign, or the browser's own name of a key: `ArrowLeft`, `Comma`, `F6`.
 */
export interface Combo {
	ctrl: boolean;
	alt: boolean;
	shift: boolean;
	meta: boolean;
	key: string;
}

export type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

export function parseCombo(written: string, isMac: boolean): Combo {
	const parts = written.split('+').map(part => part.trim());
	const key = parts.pop()!;
	const has = (name: string): boolean => parts.includes(name);
	const unknown = parts.find(part => !['Mod', 'Own', 'Ctrl', 'Alt', 'Shift', 'Meta'].includes(part));
	if (!key || unknown !== undefined)
		throw new Error('Tabbydock: "' + written + '" is not a shortcut.');
	return {
		ctrl: has('Ctrl') || has(isMac ? 'Own' : 'Mod'),
		alt: has('Alt') || (!isMac && has('Own')),
		shift: has('Shift'),
		meta: has('Meta') || (isMac && has('Mod')),
		key: key.length === 1 ? key.toUpperCase() : key,
	};
}

export function matchesCombo(combo: Combo, press: KeyPress): boolean {
	if (combo.ctrl !== press.ctrlKey || combo.alt !== press.altKey || combo.meta !== press.metaKey)
		return false;
	const isSign = /^[^A-Z0-9]$/.test(combo.key);
	// Where a sign is on a keyboard, and whether it takes Shift, depends on the country: the sign alone counts
	if (isSign)
		return press.key === combo.key;
	if (combo.shift !== press.shiftKey)
		return false;
	if (combo.key.length > 1)
		return press.key === combo.key || press.code === combo.key;
	// A keyboard of another script has no such letter: there, the key that is in its place
	const isLatin = /^[a-z0-9]$/i.test(press.key);
	return isLatin ? press.key.toUpperCase() === combo.key : press.code === (/\d/.test(combo.key) ? 'Digit' : 'Key') + combo.key;
}

const SIGNS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Escape: 'Esc' };

/** The keys to press, in order, as they are written on them */
export function comboKeys(combo: Combo, isMac: boolean): string[] {
	const names = isMac ? { ctrl: '⌃', alt: '⌥', shift: '⇧', meta: '⌘' } : { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Meta' };
	return [
		...(['ctrl', 'alt', 'shift', 'meta'] as const).filter(each => combo[each]).map(each => names[each]),
		SIGNS[combo.key] ?? combo.key,
	];
}
