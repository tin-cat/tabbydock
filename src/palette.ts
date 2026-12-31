/** The palette: one box to type in, and everything that is found by it */
import { openDialog } from './dialogs.ts';
import { icon, keysElement, make } from './elements.ts';
import { match, type Match } from './match.ts';
import type { Texts } from './texts.ts';

export interface PaletteItem {
	title: string;
	/** Beside its title, quieter */
	detail?: string;
	icon?: Element | null;
	keys?: readonly string[] | null;
	keywords?: string;
	/** [isBehind]: chosen with Ctrl (Cmd on a Mac), for a tab behind the current one */
	run(isBehind: boolean): void;
}

export interface PaletteGroup {
	title: string;
	items: PaletteItem[];
	/** How many are listed before anything is typed */
	atFirst: number;
}

/** The most a group lists once something is typed */
const FOUND = 8;
/** How long the keys rest before the application is asked, in milliseconds */
const REST = 150;

export interface PaletteOptions {
	root: HTMLElement;
	texts: Texts;
	groups: PaletteGroup[];
	/** The application's own searches */
	search: ((query: string, signal: AbortSignal) => Promise<PaletteItem[]>) | null;
	onError(error: unknown): void;
	/** What is in its box as it opens */
	typed?: string;
	onClose?(): void;
}

export interface OpenPalette {
	/** What is in its box */
	typed(): string;
	close(): void;
}

export function openPalette({ root, texts, groups, search, onError, typed = '', onClose }: PaletteOptions): OpenPalette {
	const input = make('input', 'tabbydock-palette-input', {
		type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-expanded': 'true', 'aria-controls': 'tabbydock-palette-list',
		'aria-label': texts.searchHint, placeholder: texts.searchHint,
	});
	const list = make('div', 'tabbydock-palette-list', { id: 'tabbydock-palette-list', role: 'listbox', 'aria-label': texts.groupResults });
	const status = make('p', 'tabbydock-palette-status', { role: 'status' });
	let rows: { element: HTMLElement; item: PaletteItem }[] = [];
	let active = 0;
	let results: PaletteItem[] = [];
	let asking: AbortController | null = null;
	let resting: ReturnType<typeof setTimeout> | undefined;

	const dialog = openDialog(root, 'tabbydock-palette', texts.actions.palette, [make('div', 'tabbydock-palette-content', {}, [
		make('div', 'tabbydock-palette-head', {}, [icon('search'), input]), list, status,
	])], () => {
		clearTimeout(resting);
		asking?.abort();
		onClose?.();
	});
	input.value = typed;

	function draw(): void {
		const query = input.value.trim();
		type Found = { item: PaletteItem; found: Match };
		const found = groups
			.map(group => ({
				title: group.title,
				items: query === ''
					? group.items.slice(0, group.atFirst).map((item): Found => ({ item, found: { score: 0, ranges: [] } }))
					: group.items
						.map(item => ({ item, found: match(query, item.title, (item.keywords ?? '') + ' ' + (item.detail ?? '')) }))
						.filter((each): each is Found => each.found !== null)
						.sort((one, other) => other.found.score - one.found.score)
						.slice(0, FOUND),
			}))
			// The group with the best find first; those as good, in their usual order
			.sort((one, other) => (other.items[0]?.found.score ?? 0) - (one.items[0]?.found.score ?? 0));
		// What the application found is as it gave it
		found.push({ title: texts.groupResults, items: query === '' ? [] : results.map(item => ({ item, found: match(query, item.title) ?? { score: 0, ranges: [] } })) });

		rows = [];
		list.replaceChildren(...found.filter(group => group.items.length).map((group, number) => {
			const name = 'tabbydock-palette-group-' + number;
			return make('div', 'tabbydock-palette-group', { role: 'group', 'aria-labelledby': name }, [
				make('div', 'tabbydock-palette-name', { id: name }, [group.title]),
				...group.items.map(({ item, found: { ranges } }) => {
					const element = make('div', 'tabbydock-palette-item', { role: 'option', id: 'tabbydock-palette-item-' + rows.length }, [
						make('span', 'tabbydock-palette-icon', {}, item.icon ? [item.icon] : []),
						make('span', 'tabbydock-palette-title', {}, marked(item.title, ranges)),
						...(item.detail ? [make('span', 'tabbydock-palette-detail', {}, [item.detail])] : []),
						...(item.keys ? [keysElement(item.keys)] : []),
					]);
					const index = rows.push({ element, item }) - 1;
					element.addEventListener('pointermove', () => activate(index, false));
					element.addEventListener('click', event => choose(index, event.ctrlKey || event.metaKey));
					return element;
				}),
			]);
		}));
		const isAsking = asking !== null || resting !== undefined;
		status.textContent = isAsking ? texts.searching : rows.length ? '' : texts.noResults;
		activate(Math.min(active, Math.max(0, rows.length - 1)), true);
	}

	function activate(index: number, isScrolled: boolean): void {
		rows[active]?.element.removeAttribute('aria-selected');
		active = index;
		const row = rows[index]?.element;
		row?.setAttribute('aria-selected', 'true');
		if (row)
			input.setAttribute('aria-activedescendant', row.id);
		else
			input.removeAttribute('aria-activedescendant');
		if (isScrolled)
			row?.scrollIntoView({ block: 'nearest' });
	}

	function choose(index: number, isBehind: boolean): void {
		const item = rows[index]?.item;
		if (item)
			dialog.close(() => item.run(isBehind));
	}

	/** Asks the application once the keys rest. What it was asked before is of no use any more */
	function askLater(): void {
		clearTimeout(resting);
		resting = undefined;
		asking?.abort();
		asking = null;
		const query = input.value.trim();
		if (!search || query === '') {
			results = [];
			return;
		}
		resting = setTimeout(async () => {
			resting = undefined;
			const own = asking = new AbortController();
			let given: PaletteItem[] = [];
			try {
				given = await search(query, own.signal);
			}
			catch (error) {
				if (!own.signal.aborted)
					onError(error);
			}
			if (own.signal.aborted)
				return;
			asking = null;
			results = given;
			draw();
		}, REST);
	}

	input.addEventListener('input', () => {
		active = 0;
		askLater();
		draw();
	});
	input.addEventListener('keydown', event => {
		const last = rows.length - 1;
		if (event.key === 'ArrowDown')
			activate(active >= last ? 0 : active + 1, true);
		else if (event.key === 'ArrowUp')
			activate(active <= 0 ? last : active - 1, true);
		else if (event.key === 'Enter' && !event.isComposing)
			choose(active, event.ctrlKey || event.metaKey);
		else
			return;
		event.preventDefault();
	});
	askLater();
	draw();
	input.focus();
	return { typed: () => input.value, close: () => dialog.close() };
}

/** [text] with the parts that were typed set apart */
function marked(text: string, ranges: [number, number][]): (Node | string)[] {
	const parts: (Node | string)[] = [];
	let at = 0;
	for (const [from, to] of ranges) {
		if (from < at)
			continue;
		parts.push(text.slice(at, from), make('mark', 'tabbydock-found', {}, [text.slice(from, to)]));
		at = to;
	}
	return [...parts, text.slice(at)];
}
