/** Makes the archive's shell: its menu, its search, and the three desktops someone finds the first time */
import { browserStorage, createTabbydock } from './tabbydock/tabbydock.js';
import { SPANISH } from './spanish.js';

/** An address of the archive, which may be under a path of its site: this file is at its root */
const BASE = new URL('.', import.meta.url).pathname.slice(0, -1);
const at = address => BASE + address;

const LANGUAGE_KEY = 'parallax:language';

/** The colours a desktop can be given. Bright ones: the archive is dark, and what is written on them is too */
const desktopColors = [
	['nebula', 'Nebula', '#a78bfa'], ['ember', 'Ember', '#ff8a4c'], ['aurora', 'Aurora', '#3ddbb4'],
	['signal', 'Signal', '#ff5d73'], ['sodium', 'Sodium', '#f5c542'], ['ion', 'Ion', '#4cc2ff'],
].map(([id, name, color]) => ({ id, name, color, text: '#0d0f14' }));

/* The first layout: written as the shell itself writes one, without the parts that are as usual */

const film = (slug, title) => ({ title, icon: 'film', history: [at('/films/' + slug)] });
const watching = (slug, title) => ({ title, icon: 'play', history: [at('/watch/' + slug)] });
const view = (address, title, icon) => ({ title, icon, history: [at(address)], single: at(address) });
const TABS = {
	all: { title: 'All films', icon: 'film', history: [at('/')] },
	planet: film('forbidden-planet', 'Forbidden Planet'),
	watchlist: view('/watchlist', 'Watchlist', 'bookmark'),
	rated: view('/rated', 'Your ratings', 'star'),
	arrivalon: watching('arrival', 'Arrival'),
	odysseyon: watching('2001', '2001: A Space Odyssey'),
	arrival: film('arrival', 'Arrival'),
	encounters: film('close-encounters', 'Close Encounters of the Third Kind'),
	colossus: film('colossus', 'Colossus: The Forbin Project'),
	odyssey: film('2001', '2001: A Space Odyssey'),
	runner: film('blade-runner', 'Blade Runner'),
	matrix: film('the-matrix', 'The Matrix'),
	timeline: view('/timeline', 'Timeline', 'clock'),
};

/** A desktop: its main area as columns, each with the ids of its tabs, and the areas at its sides, each with its size first */
function desktop(id, name, color, main, sides) {
	let strips = id * 10;
	const strip = tabs => ({ id: ++strips, tabs, shown: tabs[0], size: 1 });
	const columns = main.map(strip);
	return {
		id, name, color,
		layout: {
			main: { columns },
			sides: Object.entries(sides).map(([side, [size, ...tabs]]) => ({ side, size, columns: [strip(tabs)] })),
			mainPane: columns[0].id,
			focusedPane: columns[0].id,
		},
	};
}

const first = () => ({
	version: 1,
	tabs: Object.entries(TABS).map(([id, tab]) => ({ id, position: 0, ...tab })),
	desktops: {
		current: 1,
		list: [
			desktop(1, 'Collection', 'nebula', [['all', 'planet']], { right: [340, 'watchlist', 'rated'] }),
			desktop(2, 'Screening room', 'ember', [['arrivalon', 'odysseyon']], { right: [380, 'arrival', 'encounters'] }),
			desktop(3, 'Thinking machines', 'aurora', [['colossus'], ['odyssey', 'runner', 'matrix']], { bottom: [300, 'timeline'] }),
		],
	},
});

const kept = browserStorage('parallax');

/* The shell */

const menuWith = listed => [
	{
		items: [
			{ title: 'All films', address: at('/'), icon: 'film', keywords: 'collection home posters' },
			{ title: 'Timeline', address: at('/timeline'), icon: 'clock', area: 'bottom', single: true, keywords: 'years decades' },
		],
	},
	{
		title: 'Yours',
		items: [
			{ title: 'Watchlist', address: at('/watchlist'), icon: 'bookmark', area: 'right', single: true, badge: listed, keywords: 'later queue' },
			{ title: 'Your ratings', address: at('/rated'), icon: 'star', area: 'right', single: true, keywords: 'stars best' },
		],
	},
	{
		title: 'The archive',
		items: [
			{ title: 'Look and feel', address: at('/look'), icon: 'sliders', area: 'right', single: true, keywords: 'settings style theme colours colors dark light corners' },
		],
	},
];

/** The shell's own words, in the language chosen from the palette. The archive's pages are in English only */
const texts = () => localStorage.getItem(LANGUAGE_KEY) === 'es' ? SPANISH : {};

const dock = createTabbydock(document.getElementById('shell'), {
	home: at('/'),
	scope: at('/'),
	name: 'Parallax',
	storage: { ...kept, readLast: () => kept.readLast() ?? first() },
	icons: { sprite: at('/icons.svg') },
	menu: menuWith(null),
	search: at('/search.json?q='),
	commands: [
		{
			title: 'English or Spanish (español)', icon: 'globe', keywords: 'language idioma lengua',
			run() {
				localStorage.setItem(LANGUAGE_KEY, localStorage.getItem(LANGUAGE_KEY) === 'es' ? 'en' : 'es');
				dock.update({ texts: texts() });
			},
		},
	],
	desktopColors,
	texts: texts(),
});

/** How many films wait, on the menu */
async function count() {
	const { listed } = await (await fetch(at('/counts.json'))).json();
	dock.update({ menu: menuWith(listed || null) });
}
// Whoever says that a film has changed (a page, another window), the menu counts again
dock.on('changed', () => void count());
void count();

/** The pages wear the colour of the desktop in front, as the shell does: look.js keeps it, and each page hears of it */
function wearDesktop({ desktops }) {
	ParallaxLook.wear(desktopColors.find(each => each.id === desktops.find(desktop => desktop.isCurrent).color)?.color ?? '');
}
dock.on('change', wearDesktop);
wearDesktop(dock.state);
