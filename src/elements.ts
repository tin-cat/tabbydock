/** The few elements the shell is made of */

export function make<Name extends keyof HTMLElementTagNameMap>(name: Name, className: string, attributes: Record<string, string> = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[Name] {
	const element = document.createElement(name);
	element.className = className;
	for (const [attribute, value] of Object.entries(attributes))
		element.setAttribute(attribute, value);
	element.append(...children);
	return element;
}

const ICONS = {
	back: 'M10 3 5 8l5 5',
	forward: 'm6 3 5 5-5 5',
	plus: 'M8 3.5v9M3.5 8h9',
	close: 'm4.5 4.5 7 7m0-7-7 7',
	more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
	search: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.5 10.5 14 14',
	menu: 'M2.5 4h11m-11 4h11m-11 4h11',
	foldLeft: 'm8.5 4.5-3.5 3.5 3.5 3.5m3.5-7L8.5 8l3.5 3.5',
	foldRight: 'm7.5 4.5 3.5 3.5-3.5 3.5m-3.5-7L7.5 8 4 11.5',
	down: 'm4 6 4 4 4-4',
	up: 'm4 10 4-4 4 4',
	left: 'M2.5 3h11v10h-11Zm4 0v10',
	top: 'M2.5 3h11v10h-11Zm0 4h11',
	right: 'M2.5 3h11v10h-11Zm7 0v10',
	bottom: 'M2.5 3h11v10h-11Zm0 6h11',
	layouts: 'M2.5 3h11v10h-11Zm5 0v10m0-5h6',
	desktops: 'M1.5 2.5h9v7h-9Zm11 3h2v8h-9v-2',
	newDesktop: 'M1.5 2.5h13v11h-13Zm6.5 3v5M5.5 8h5',
	check: 'm3.5 8.5 3 3 6-7',
	rename: 'M3 13h2.5L13 5.5 10.5 3 3 10.5Z',
	color: 'M8 1.5s4.5 4.6 4.5 8a4.5 4.5 0 0 1-9 0c0-3.4 4.5-8 4.5-8Z',
	keyboard: 'M1.5 4h13v8h-13Zm3 2.5h.01m2.3 0h.01m2.3 0h.01m2.3 0h.01M5 9.5h6',
	popOut: 'M9 2.5h4.5V7m0-4.5L8 8m-1.5-5h-4v10.5H13v-4',
	bringBack: 'M13 3 7.5 8.5m0-4.5v4.5H12M6.5 3h-4v10.5H13v-4',
	reload: 'M13 8a5 5 0 1 1-1.5-3.5L13 6m0-3.5V6H9.5',
	remove: 'M3 4.5h10m-6.5 0V3h3v1.5m-5 0 .5 8.5h6l.5-8.5',
};
export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
	const namespace = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(namespace, 'svg');
	svg.setAttribute('viewBox', '0 0 16 16');
	svg.setAttribute('class', 'tabbydock-icon tabbydock-icon--' + name);
	svg.setAttribute('aria-hidden', 'true');
	const path = document.createElementNS(namespace, 'path');
	path.setAttribute('d', ICONS[name]);
	svg.append(path);
	return svg;
}

export function iconButton(name: IconName, label: string, onClick: (button: HTMLButtonElement) => void): HTMLButtonElement {
	const button = make('button', 'tabbydock-button', { type: 'button', title: label, 'aria-label': label }, [icon(name)]);
	button.addEventListener('click', () => onClick(button));
	return button;
}

/**
 * How the application's icons are drawn from their names: by a function; from an SVG file whose symbols have those
 * names as ids; or by a font's classes, the name put at the end.
 */
export type Icons = ((name: string) => Element | null) | { sprite: string } | { classes: string };

export function drawIcon(icons: Icons | undefined, name: string | null | undefined): Element | null {
	if (!icons || !name)
		return null;
	if (typeof icons === 'function')
		return icons(name);
	if ('classes' in icons)
		return make('i', icons.classes + name + ' tabbydock-app-icon', { 'aria-hidden': 'true' });
	const namespace = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(namespace, 'svg');
	svg.setAttribute('class', 'tabbydock-app-icon');
	svg.setAttribute('aria-hidden', 'true');
	const use = document.createElementNS(namespace, 'use');
	use.setAttribute('href', icons.sprite + '#' + name);
	svg.append(use);
	return svg;
}

/** The keys of a shortcut, each as a key */
export function keysElement(keys: readonly string[]): HTMLElement {
	return make('span', 'tabbydock-keys', {}, keys.map(key => make('kbd', 'tabbydock-key', {}, [key])));
}

/** Puts [children] in [parent] in that order, touching only what is out of place: an element moved loses the focus */
export function arrange(parent: HTMLElement, children: readonly HTMLElement[]): void {
	for (const child of [...parent.children])
		if (!children.includes(child as HTMLElement))
			child.remove();
	// An element that is moved loses the focus: around the one that has it, it is the others that move
	const focused = children.find(child => child.parentElement === parent && child.contains(document.activeElement));
	children.forEach((child, index) => {
		while (child === focused && parent.children[index] !== child)
			parent.append(parent.children[index]!);
		if (parent.children[index] !== child)
			parent.insertBefore(child, parent.children[index] ?? null);
	});
}

/** Written only when it is another text: a screen reader takes any writing for news */
export function setText(element: HTMLElement, text: string): void {
	if (element.textContent !== text)
		element.textContent = text;
}

export const tabElementId = (tab: string): string => 'tabbydock-tab-' + tab;
export const panelElementId = (tab: string): string => 'tabbydock-panel-' + tab;
