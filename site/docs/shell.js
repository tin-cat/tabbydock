/** The shell the documentation is read in: its pages are files, so the address of the tab in front is kept after the # */
import { browserStorage, createTabbydock } from '../tabbydock/tabbydock.js';
import contents from './contents.js';

const pages = new URL('pages/', import.meta.url).pathname;

const sections = Map.groupBy(contents, page => page.section);

createTabbydock(document.getElementById('shell'), {
	home: pages + 'index.html',
	scope: pages,
	addressBar: 'hash',
	name: 'Tabbydock',
	storage: browserStorage('tabbydock-docs'),
	icons: { sprite: new URL('icons.svg', import.meta.url).pathname },
	menu: [...sections].map(([title, items]) => ({ title, items: items.map(page => ({ title: page.title, address: pages + page.to, icon: page.icon })) })),
	// Every part of every page, found from the palette
	screens: contents.flatMap(page => page.headings.map(heading => ({ title: `${page.title}: ${heading.title}`, address: `${pages}${page.to}#${heading.id}`, icon: page.icon }))),
});
