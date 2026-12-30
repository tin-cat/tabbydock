/** Where layouts are kept between visits. It is the application's choice: it gives an object with these functions */
import type { SavedLayout, SavedShell } from './saved.ts';

export interface LayoutStorage {
	/**
	 * Whose layouts they are. What this browser tab remembers for a reload is kept under it too, so that a person who
	 * signs in after another does not find the other's tabs.
	 */
	key: string;
	/** The shell as it was last left; undefined or null with none. What it gives is checked before it is used */
	readLast(): unknown;
	/** Called as the shell changes, and once more as it goes */
	writeLast(saved: SavedShell): unknown;
	/** The names of the saved layouts */
	list(): string[] | Promise<string[]>;
	read(name: string): unknown;
	write(name: string, saved: SavedLayout): unknown;
	remove(name: string): unknown;
}

/** Keeps the layouts in this browser. [key]: whose they are, such as the person's id */
export function browserStorage(key: string): LayoutStorage {
	const last = 'tabbydock:' + key + ':last';
	const named = 'tabbydock:' + key + ':layouts';
	const readAll = (): Map<string, unknown> => {
		const kept = parse(window.localStorage.getItem(named));
		return new Map(typeof kept === 'object' && kept !== null ? Object.entries(kept) : []);
	};
	const writeAll = (all: Map<string, unknown>): void => window.localStorage.setItem(named, JSON.stringify(Object.fromEntries(all)));
	return {
		key,
		readLast: () => parse(window.localStorage.getItem(last)),
		writeLast: saved => window.localStorage.setItem(last, JSON.stringify(saved)),
		list: () => [...readAll().keys()].sort((one, other) => one.localeCompare(other)),
		read: name => readAll().get(name),
		write: (name, saved) => writeAll(readAll().set(name, saved)),
		remove: name => {
			const all = readAll();
			all.delete(name);
			writeAll(all);
		},
	};
}

/** What was kept as JSON; nothing when it is not JSON, as anything on the same site may have written there */
export function parse(kept: string | null): unknown {
	try {
		return kept === null ? null : JSON.parse(kept);
	}
	catch {
		return null;
	}
}
