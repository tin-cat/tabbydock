/** The rail on the left: the application's menu, folded to its icons or open. On a narrow screen it is a menu that opens over it */
import { drawIcon, icon, iconButton, keysElement, make, type Icons } from './elements.ts';
import type { AreaName } from './layout.ts';
import type { Texts } from './texts.ts';

/** A screen of the application */
export interface Screen {
	title: string;
	address: string;
	icon?: string;
	/** A few characters beside its name, such as a count */
	badge?: string | number | null;
	/** Other words the palette finds it by */
	keywords?: string;
	/** The area it opens in, the main one when not given */
	area?: AreaName;
	/** A view: open only once, and never put to sleep */
	single?: boolean;
}

export interface MenuSection {
	title?: string;
	items: Screen[];
}

export interface Rail {
	element: HTMLElement;
	/** [current]: the path of the page the rail follows */
	render(isFolded: boolean, current: string | null): void;
}

export interface RailOptions {
	menu: MenuSection[];
	icons: Icons | undefined;
	texts: Texts;
	/** The keys of the palette, to show beside its button */
	paletteKeys: readonly string[] | null;
	/** The parts the application fills */
	brand: HTMLElement;
	foot: HTMLElement;
	onOpen(screen: Screen, isBehind: boolean): void;
	onPalette(): void;
	onFold(): void;
}

export function createRail({ menu, icons, texts, paletteKeys, brand, foot, onOpen, onPalette, onFold }: RailOptions): Rail {
	const links: { link: HTMLAnchorElement; path: string; title: string }[] = [];
	const search = make('button', 'tabbydock-rail-search', { type: 'button', title: texts.searchHint, 'aria-haspopup': 'dialog' }, [
		icon('search'), make('span', 'tabbydock-rail-title', {}, [texts.search]), ...(paletteKeys ? [keysElement(paletteKeys)] : []),
	]);
	search.addEventListener('click', onPalette);

	const sections = menu.map(section => make('div', 'tabbydock-rail-section', {}, [
		...(section.title ? [make('h2', 'tabbydock-rail-name', {}, [make('span', '', {}, [section.title])])] : []),
		make('ul', 'tabbydock-rail-list', {}, section.items.map(item => {
			const drawn = drawIcon(icons, item.icon) ?? make('span', 'tabbydock-rail-letter', { 'aria-hidden': 'true' }, [[...item.title][0] ?? '']);
			// A link like any other, so that the browser says where it leads
			const link = make('a', 'tabbydock-rail-item', { href: item.address }, [drawn, make('span', 'tabbydock-rail-title', {}, [item.title])]);
			if (item.badge != null && item.badge !== '')
				link.append(make('span', 'tabbydock-badge', {}, [String(item.badge)]));
			const open = (event: MouseEvent): void => {
				if (event.button > 1 || event.altKey)
					return;
				event.preventDefault();
				onOpen(item, event.button === 1 || event.ctrlKey || event.metaKey);
			};
			link.addEventListener('click', open);
			link.addEventListener('auxclick', open);
			links.push({ link, path: new URL(link.href).pathname, title: item.title });
			return make('li', '', {}, [link]);
		})),
	]));
	const fold = iconButton('foldLeft', texts.actions.foldRail, onFold);
	const element = make('nav', 'tabbydock-rail', { 'aria-label': texts.menu }, [
		brand, search, make('div', 'tabbydock-rail-sections', {}, sections), make('div', 'tabbydock-rail-end', {}, [foot, fold]),
	]);

	return {
		element,
		render(isFolded, current) {
			element.classList.toggle('is-folded', isFolded);
			const label = isFolded ? texts.unfoldRail : texts.actions.foldRail;
			fold.title = label;
			fold.setAttribute('aria-label', label);
			fold.setAttribute('aria-expanded', String(!isFolded));
			fold.replaceChildren(icon(isFolded ? 'foldRight' : 'foldLeft'));
			// The item whose path is the closest to the page's: the one of a list stays marked in what is under it
			const closest = links
				.filter(({ path }) => current !== null && (current === path || (path !== '/' && current.startsWith(path.replace(/\/$/, '') + '/'))))
				.sort((one, other) => other.path.length - one.path.length)[0];
			for (const each of links) {
				if (each === closest)
					each.link.setAttribute('aria-current', 'page');
				else
					each.link.removeAttribute('aria-current');
				// Folded, the icon is all there is to see: its name is in a tooltip
				if (isFolded)
					each.link.title = each.title;
				else
					each.link.removeAttribute('title');
			}
		},
	};
}
