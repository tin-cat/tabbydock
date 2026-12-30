/** The bar under the shell: the desktops, the application's status, and a few of the shell's own buttons. On a narrow screen, the way around it */
import { createMark, sumAttention, type Attention, type Mark } from './attention.ts';
import { arrange, icon, iconButton, make, setText, type IconName } from './elements.ts';
import type { ActionName, Texts } from './texts.ts';

/** What the bar shows of a desktop */
export interface DesktopView {
	id: number;
	name: string;
	/** A colour of CSS, null for none */
	color: string | null;
	attention: Attention;
	isUnsaved: boolean;
}

export interface BarState {
	isNarrow: boolean;
	/** Every desktop, and which is on the screen */
	desktops: DesktopView[];
	desktop: number;
}

export interface Bar {
	element: HTMLElement;
	render(state: BarState): void;
	/** Where a desktop is chosen in the bar */
	desktopElement(id: number): HTMLElement;
	/** What stands at a point of the list of desktops: one by its id, null for the button of a new one; undefined for neither */
	desktopAt(x: number, y: number): { desktop: number | null; box: DOMRect } | undefined;
}

interface DesktopPart {
	element: HTMLButtonElement;
	color: HTMLElement;
	name: HTMLElement;
	mark: Mark;
	unsaved: HTMLElement;
}

export function createBar({ texts, status, hasLayouts, hasMenu, hasDesktops, onMenu, onAction, onDesktop, onDesktopMenu, onDesktops }: {
	texts: Texts;
	/** The part the application fills */
	status: HTMLElement;
	hasLayouts: boolean;
	hasMenu: boolean;
	/** Not in a window that a tab was moved to */
	hasDesktops: boolean;
	onMenu(): void;
	onAction(name: ActionName): void;
	onDesktop(id: number): void;
	/** What can be done with a desktop is asked for */
	onDesktopMenu(id: number, at: HTMLElement): void;
	/** On a narrow screen: the list of them */
	onDesktops(at: HTMLElement): void;
}): Bar {
	const action = (name: ActionName, drawn: IconName): HTMLButtonElement => iconButton(drawn, texts.actions[name], () => onAction(name));
	const named = (drawn: IconName, label: string, onClick: (button: HTMLElement) => void): { button: HTMLButtonElement; name: HTMLElement; mark: Mark } => {
		const mark = createMark(texts);
		const name = make('span', 'tabbydock-bar-name', {}, [label]);
		const button = make('button', 'tabbydock-bar-button', { type: 'button' }, [icon(drawn), name, ...mark.elements]);
		button.addEventListener('click', () => onClick(button));
		return { button, name, mark };
	};
	const [layouts, shortcuts] = [action('layouts', 'layouts'), action('shortcuts', 'keyboard')];
	const [menu, search] = [named('menu', texts.menu, onMenu), named('search', texts.search, () => onAction('palette'))];
	const [chosen, another] = [named('desktops', '', onDesktops), named('plus', texts.actions.newDesktop, () => onAction('newDesktop'))];
	chosen.button.setAttribute('aria-haspopup', 'menu');
	const element = make('footer', 'tabbydock-bar');

	const parts = new Map<number, DesktopPart>();
	const plus = action('newDesktop', 'plus');
	const list = make('div', 'tabbydock-desktops-list');
	const desktopList = make('nav', 'tabbydock-desktops', { 'aria-label': texts.desktops }, [list, plus]);

	function makeDesktop(id: number): DesktopPart {
		const part: DesktopPart = {
			element: make('button', 'tabbydock-desktop', { type: 'button' }),
			color: make('span', 'tabbydock-swatch'),
			name: make('span', 'tabbydock-desktop-name'),
			mark: createMark(texts),
			unsaved: make('span', 'tabbydock-hidden'),
		};
		part.element.append(part.color, part.name, ...part.mark.elements, part.unsaved);
		part.element.addEventListener('click', event => {
			if (part.element.getAttribute('aria-current') !== 'true')
				onDesktop(id);
			// The second press of a double one, on a desktop that the first has just brought, asks for nothing more
			else if (event.detail < 2)
				onDesktopMenu(id, part.element);
		});
		part.element.addEventListener('contextmenu', event => {
			event.preventDefault();
			onDesktopMenu(id, part.element);
		});
		parts.set(id, part);
		return part;
	}

	function renderDesktops(desktops: DesktopView[], current: number): void {
		arrange(list, desktops.map(({ id, name, color, attention, isUnsaved }) => {
			const part = parts.get(id) ?? makeDesktop(id);
			const isCurrent = id === current;
			setText(part.name, name);
			part.element.title = name;
			part.color.hidden = color === null;
			part.color.style.background = color ?? '';
			part.mark.set(attention);
			setText(part.unsaved, isUnsaved ? ' (' + texts.unsaved + ')' : '');
			part.element.classList.toggle('is-unsaved', isUnsaved);
			const wasCurrent = part.element.getAttribute('aria-current') === 'true';
			part.element.setAttribute('aria-current', String(isCurrent));
			// Pressed again, the one on the screen opens its menu
			if (isCurrent)
				part.element.setAttribute('aria-haspopup', 'menu');
			else
				part.element.removeAttribute('aria-haspopup');
			if (isCurrent && !wasCurrent)
				requestAnimationFrame(() => part.element.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
			return part.element;
		}));
		for (const id of parts.keys())
			if (!desktops.some(each => each.id === id))
				parts.delete(id);
	}

	return {
		element,
		render({ isNarrow, desktops, desktop }) {
			// One alone is not spoken of: there is only what makes another
			const areSeveral = desktops.length > 1;
			renderDesktops(areSeveral ? desktops : [], desktop);
			setText(chosen.name, desktops.find(each => each.id === desktop)!.name);
			// Those that are out of sight: what is asked for in this one is on its own tabs
			chosen.mark.set(sumAttention(desktops.filter(each => each.id !== desktop).map(each => each.attention)));
			arrange(element, isNarrow
				? [...(hasMenu ? [menu.button] : []), ...(hasDesktops ? [(areSeveral ? chosen : another).button] : []), search.button]
				: [...(hasDesktops ? [desktopList] : []), status, ...(hasLayouts ? [layouts] : []), shortcuts]);
		},
		desktopElement(id) {
			const part = parts.get(id);
			return desktopList.isConnected && part ? part.element : chosen.button;
		},
		desktopAt(x, y) {
			if (!desktopList.isConnected)
				return undefined;
			const seen = list.getBoundingClientRect();
			for (const [id, part] of [...[...parts].map(([id, { element: button }]) => [id, button] as const), [null, plus] as const]) {
				const box = part.getBoundingClientRect();
				// One scrolled out of the list is not there to let a tab go on
				const isSeen = id === null || (x >= seen.left && x < seen.right);
				if (isSeen && x >= box.left && x < box.right && y >= box.top && y < box.bottom)
					return { desktop: id, box };
			}
			return undefined;
		},
	};
}
