/**
 * The options a shell is given while it is open, asked of the application again. They come from outside the shell's
 * own code (an address answers them, or a function of the application's), so they are read before they are used:
 * `readFresh` gives options of the right shape, or throws and nothing of the shell is changed.
 */
import { AREA_NAMES } from './layout.ts';
import type { ChangeableOptions, TabbydockOptions } from './tabbydock.ts';

type Raw = Record<string, unknown>;
type Check = (value: unknown) => boolean;

const isText: Check = value => typeof value === 'string';
const isNumber: Check = value => typeof value === 'number' && Number.isFinite(value);
const isRun: Check = value => typeof value === 'function';
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const optional = (check: Check): Check => value => value === undefined || check(value);
const listOf = (check: Check): Check => value => Array.isArray(value) && value.every(check);
const mapOf = (check: Check): Check => value => isObject(value) && Object.values(value).every(check);
/** An object whose named parts pass their checks; what else it has is not looked at, and not used */
const shaped = (parts: Record<string, Check>): Check => value => isObject(value) && Object.entries(parts).every(([key, check]) => check(value[key]));

const isScreen = shaped({
	title: isText,
	address: isText,
	icon: optional(isText),
	badge: optional(value => value === null || isText(value) || isNumber(value)),
	keywords: optional(isText),
	area: optional(value => (AREA_NAMES as readonly unknown[]).includes(value)),
	single: optional(value => typeof value === 'boolean'),
});

/** What may change while the shell is open, each with what it must be */
const CHANGEABLE: Record<keyof ChangeableOptions, Check> = {
	name: isText,
	menu: listOf(shaped({ title: optional(isText), items: listOf(isScreen) })),
	screens: listOf(isScreen),
	commands: listOf(shaped({ title: isText, icon: optional(isText), keywords: optional(isText), shortcut: optional(isText), run: isRun })),
	search: value => isText(value) || isRun(value),
	texts: value => isObject(value) && Object.entries(value).every(([key, text]) => key === 'actions' || key === 'colors' ? mapOf(isText)(text) : isText(text)),
	shortcuts: mapOf(value => value === null || isText(value)),
	desktopColors: listOf(shaped({ id: isText, name: isText, color: isText, text: optional(isText) })),
	icons: value => isRun(value) || shaped({ sprite: isText })(value) || shaped({ classes: isText })(value),
	sleepAfter: isNumber,
	narrowBelow: isNumber,
	reuseTabs: value => typeof value === 'boolean',
	version: isText,
	pagesVersion: isText,
};

/** The options that are set once, when the shell is made */
const SET_ONCE: Record<Exclude<keyof TabbydockOptions, keyof ChangeableOptions>, true> = { home: true, scope: true, storage: true, addressBar: true, refresh: true };

export interface Fresh {
	options: ChangeableOptions;
	/** What was given besides and why it is not taken, to be told to who wrote it; null with nothing */
	refused: string | null;
}

/** What [raw] gives the shell to change, or an error that says which option is not as it must be */
export function readFresh(raw: unknown): Fresh {
	if (!isObject(raw))
		throw new Error('Tabbydock: the fresh options are not an object.');
	const options: Raw = {};
	const setOnce: string[] = [];
	const unknown: string[] = [];
	for (const [key, value] of Object.entries(raw)) {
		if (!Object.hasOwn(CHANGEABLE, key))
			(Object.hasOwn(SET_ONCE, key) ? setOnce : unknown).push(key);
		else if (value === undefined)
			continue;
		else if (CHANGEABLE[key as keyof ChangeableOptions](value))
			options[key] = value;
		else
			throw new Error('Tabbydock: the fresh option "' + key + '" is not what the documentation says it is.');
	}
	const reasons = [
		...(setOnce.length ? ['set once, when the shell is made: ' + setOnce.join(', ')] : []),
		...(unknown.length ? ['not options of the shell: ' + unknown.join(', ')] : []),
	];
	return { options, refused: reasons.join('; ') || null };
}
