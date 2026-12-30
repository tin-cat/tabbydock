/**
 * What opens over the shell: the browser's own modal dialog, which keeps the keys inside it, makes the rest of the
 * shell and its frames unreachable, closes with Escape and gives the focus back to where it was.
 */
import { icon, iconButton, keysElement, make, type IconName } from './elements.ts';
import type { Texts } from './texts.ts';

export interface OpenDialog {
	element: HTMLDialogElement;
	/** Closes it, the focus back where it was, and then runs [after] */
	close(after?: () => void): void;
}

export function openDialog(root: HTMLElement, className: string, label: string, content: Node[], onClose?: () => void): OpenDialog {
	const element = make('dialog', 'tabbydock-dialog ' + className, { 'aria-label': label }, content);
	// Its content covers it whole, so what is pressed on the dialog itself was pressed outside it
	element.addEventListener('pointerdown', event => {
		if (event.target === element) {
			event.preventDefault();
			element.close();
		}
	});
	element.addEventListener('contextmenu', event => event.preventDefault());
	element.addEventListener('close', () => {
		element.remove();
		onClose?.();
	});
	root.append(element);
	element.showModal();
	return {
		element,
		close(after) {
			element.close();
			after?.();
		},
	};
}

export interface Question {
	title: string;
	text?: string;
	yes: string;
	/** None for something only to be told */
	no?: string;
}

/** Asks, and gives the answer: false when it is dismissed */
export function ask(root: HTMLElement, { title, text, yes, no }: Question): Promise<boolean> {
	return new Promise(resolve => {
		let answer = false;
		const button = (label: string, value: boolean, className: string): HTMLButtonElement => {
			const element = make('button', 'tabbydock-choice ' + className, { type: 'button' }, [label]);
			element.addEventListener('click', () => {
				answer = value;
				dialog.close();
			});
			return element;
		};
		const dialog = openDialog(root, 'tabbydock-question', title, [make('div', 'tabbydock-question-content', {}, [
			make('h2', 'tabbydock-question-title', {}, [title]),
			...(text ? [make('p', 'tabbydock-question-text', {}, [text])] : []),
			// The safe answer first, where the focus lands
			make('div', 'tabbydock-question-choices', {}, [...(no ? [button(no, false, '')] : []), button(yes, true, 'is-main')]),
		])], () => resolve(answer));
	});
}

/** Asks for a few words, [value] at first, and gives them: null when it is dismissed */
export function askText(root: HTMLElement, { title, value, most, yes, no }: { title: string; value: string; most: number; yes: string; no: string }): Promise<string | null> {
	return new Promise(resolve => {
		let answer: string | null = null;
		const input = make('input', 'tabbydock-input', { type: 'text', name: 'name', maxlength: String(most), autocomplete: 'off', 'aria-label': title });
		input.value = value;
		const cancel = make('button', 'tabbydock-choice', { type: 'button' }, [no]);
		cancel.addEventListener('click', () => dialog.close());
		const form = make('form', 'tabbydock-question-form', { method: 'dialog' }, [
			input, make('div', 'tabbydock-question-choices', {}, [cancel, make('button', 'tabbydock-choice is-main', { type: 'submit' }, [yes])]),
		]);
		form.addEventListener('submit', event => {
			event.preventDefault();
			answer = input.value;
			dialog.close();
		});
		const dialog = openDialog(root, 'tabbydock-question', title, [make('div', 'tabbydock-question-content', {}, [make('h2', 'tabbydock-question-title', {}, [title]), form])], () => resolve(answer));
		input.select();
	});
}

export interface MenuItem {
	title: string;
	/** After its title: what it is marked with */
	marks?: Element[];
	icon?: IconName | Element | null;
	keys?: readonly string[] | null;
	isDisabled?: boolean;
	/** For one of several of which one is chosen: whether it is this */
	isChosen?: boolean;
	run(): void;
}

/** A menu under an element, or where the pointer is. [items]: groups, with a line between them */
export function openMenu(root: HTMLElement, label: string, groups: MenuItem[][], at: Element | { x: number; y: number }): void {
	const rows: HTMLButtonElement[] = [];
	const list = make('div', 'tabbydock-menu-list', { role: 'menu', 'aria-label': label });
	for (const group of groups.filter(each => each.length)) {
		if (rows.length)
			list.append(make('div', 'tabbydock-menu-line', { role: 'separator' }));
		for (const item of group) {
			const row = make('button', 'tabbydock-menu-item', { type: 'button', role: 'menuitem', tabindex: '-1' }, [
				make('span', 'tabbydock-menu-icon', {}, item.icon ? [typeof item.icon === 'string' ? icon(item.icon) : item.icon] : []),
				make('span', 'tabbydock-menu-title', {}, [item.title]),
				...(item.marks ?? []),
				...(item.isChosen ? [icon('check')] : []),
				...(item.keys ? [keysElement(item.keys)] : []),
			]);
			row.disabled = item.isDisabled === true;
			if (item.isChosen !== undefined) {
				row.setAttribute('role', 'menuitemradio');
				row.setAttribute('aria-checked', String(item.isChosen));
			}
			row.addEventListener('click', () => dialog.close(() => item.run()));
			row.addEventListener('pointermove', () => row.focus({ preventScroll: true }));
			rows.push(row);
			list.append(row);
		}
	}

	const usable = rows.filter(row => !row.disabled);
	list.addEventListener('keydown', event => {
		const index = usable.indexOf(document.activeElement as HTMLButtonElement);
		const typed = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey ? event.key.toLowerCase() : null;
		const next = {
			ArrowDown: usable[(index + 1) % usable.length],
			ArrowUp: usable.at(index <= 0 ? -1 : index - 1),
			Home: usable[0],
			End: usable.at(-1),
		}[event.key] ?? (typed && typed !== ' ' ? [...usable.slice(index + 1), ...usable].find(row => row.textContent.trim().toLowerCase().startsWith(typed)) : undefined);
		if (event.key === 'Tab')
			dialog.close();
		else if (next)
			next.focus();
		else
			return;
		event.preventDefault();
	});

	const dialog = openDialog(root, 'tabbydock-menu', label, [list]);
	const box = at instanceof Element ? at.getBoundingClientRect() : { left: at.x, right: at.x, bottom: at.y, top: at.y };
	const { width, height } = dialog.element.getBoundingClientRect();
	const margin = 8;
	const left = box.left + width > window.innerWidth - margin ? box.right - width : box.left;
	const top = box.bottom + height > window.innerHeight - margin ? box.top - height : box.bottom;
	dialog.element.style.left = Math.max(margin, left) + 'px';
	dialog.element.style.top = Math.max(margin, top) + 'px';
	usable[0]?.focus();
}

/** Every shortcut there is, in groups */
export function openShortcuts(root: HTMLElement, texts: Texts, groups: { title: string; rows: { title: string; keys: (readonly string[])[] }[] }[]): void {
	const close = make('button', 'tabbydock-button', { type: 'button', title: texts.close, 'aria-label': texts.close }, [icon('close')]);
	close.addEventListener('click', () => dialog.close());
	const dialog = openDialog(root, 'tabbydock-shortcuts', texts.actions.shortcuts, [make('div', 'tabbydock-shortcuts-content', {}, [
		make('header', 'tabbydock-shortcuts-head', {}, [make('h2', 'tabbydock-shortcuts-title', {}, [texts.actions.shortcuts]), close]),
		make('div', 'tabbydock-shortcuts-groups', { tabindex: '0' }, groups.filter(group => group.rows.length).map(group => make('section', 'tabbydock-shortcuts-group', {}, [
			make('h3', 'tabbydock-shortcuts-name', {}, [group.title]),
			make('dl', 'tabbydock-shortcuts-list', {}, group.rows.map(row => make('div', 'tabbydock-shortcuts-row', {}, [
				make('dt', '', {}, [row.title]),
				make('dd', '', {}, row.keys.map(each => keysElement(each))),
			]))),
		]))),
	])]);
}

export interface LayoutsDialog {
	list(): Promise<string[]>;
	save(name: string): Promise<void>;
	open(name: string): void;
	/** In a desktop of its own */
	openApart(name: string): void;
	remove(name: string): Promise<void>;
	onError(error: unknown): void;
}

/** The saved layouts: save the tabs as they are now under a name, open one, delete one */
export function openLayouts(root: HTMLElement, texts: Texts, layouts: LayoutsDialog, fill: (text: string, name: string) => string): void {
	const input = make('input', 'tabbydock-input', { type: 'text', name: 'name', maxlength: '80', autocomplete: 'off', 'aria-label': texts.layoutName, placeholder: texts.layoutName, required: '' });
	const form = make('form', 'tabbydock-layouts-form', { method: 'dialog' }, [input, make('button', 'tabbydock-choice is-main', { type: 'submit' }, [texts.saveLayout])]);
	const rows = make('ul', 'tabbydock-layouts-list');
	const problem = make('p', 'tabbydock-layouts-problem', { role: 'alert' });
	const dialog = openDialog(root, 'tabbydock-layouts', texts.actions.layouts, [make('div', 'tabbydock-layouts-content', {}, [
		make('h2', 'tabbydock-question-title', {}, [texts.actions.layouts]), form, problem, rows,
	])]);

	const attempt = async (work: () => Promise<void>): Promise<void> => {
		problem.textContent = '';
		try {
			await work();
		}
		catch (error) {
			problem.textContent = texts.saveFailed;
			layouts.onError(error);
		}
	};
	const draw = async (): Promise<void> => {
		const names = await layouts.list();
		rows.replaceChildren(...names.length ? names.map(name => {
			const open = make('button', 'tabbydock-layouts-open', { type: 'button', 'aria-label': fill(texts.openLayout, name) }, [icon('layouts'), make('span', '', {}, [name])]);
			open.addEventListener('click', () => dialog.close(() => layouts.open(name)));
			const apart = iconButton('newDesktop', fill(texts.openLayoutApart, name), () => dialog.close(() => layouts.openApart(name)));
			const remove = iconButton('remove', fill(texts.removeLayout, name), () => attempt(async () => {
				await layouts.remove(name);
				await draw();
				input.focus();
			}));
			return make('li', 'tabbydock-layouts-row', {}, [open, apart, remove]);
		}) : [make('li', 'tabbydock-layouts-none', {}, [texts.noLayouts])]);
	};
	form.addEventListener('submit', event => {
		event.preventDefault();
		const name = input.value.trim();
		if (name)
			void attempt(async () => {
				await layouts.save(name);
				input.value = '';
				await draw();
			});
	});
	void attempt(draw);
	input.focus();
}
