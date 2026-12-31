/** Makes the garden's shell: its menu, its commands, where its layouts are kept, and what the tour and the settings ask of it */
import { browserStorage, createTabbydock } from './tabbydock/tabbydock.js';
import { SPANISH } from './spanish.js';

/** An address of the garden, which may be under a path of its site: this file is at its root */
const BASE = new URL('.', import.meta.url).pathname.slice(0, -1);
const at = address => BASE + address;

const OPTIONS_KEY = 'garden:window';
const channel = new BroadcastChannel('garden');

/* What was chosen in Look and feel for the shell itself */

function chosen() {
	let kept = null;
	try {
		kept = JSON.parse(localStorage.getItem(OPTIONS_KEY));
	}
	catch {
		// Not ours, or cut short: as if nothing had been chosen
	}
	return { texts: kept?.language === 'es' ? SPANISH : {}, sleepAfter: Number(kept?.sleep ?? 1800) };
}

/* The first layout, and two saved ones: written as the shell itself writes them, without the parts that are as usual */

const ADDRESSES = {
	today: ['Today', 'sun', at('/')], plants: ['Plants', 'leaf', at('/plants')], map: ['Map', 'map', at('/map')], tour: ['Tour', 'compass', at('/tour')], journal: ['Journal', 'book', at('/journal')],
	round: ["Today's round", 'round', at('/round'), true], readings: ['Readings', 'gauge', at('/readings'), true],
	aloe: ['Spiral aloe', 'leaf', at('/plants/aloe-polyphylla')], agave: ['Queen Victoria agave', 'leaf', at('/plants/agave-victoriae-reginae')],
};

function arrangement(main, right = [], bottom = []) {
	const tabs = [...main, right, bottom].flat();
	const column = (names, index) => ({ id: index + 1, tabs: names, shown: names[0], size: 1 });
	return {
		version: 1,
		tabs: tabs.map(id => {
			const [title, icon, address, isView] = ADDRESSES[id];
			return { id, title, icon, single: isView ? address : null, history: [address], position: 0 };
		}),
		layout: {
			main: { columns: main.map(column) },
			sides: [
				{ side: 'bottom', columns: bottom.length ? [column(bottom, 20)] : [], size: 262 },
				{ side: 'right', columns: right.length ? [column(right, 10)] : [], size: 330 },
			],
			sizes: { bottom: 262, right: 330 },
			mainPane: 1,
			focusedPane: 1,
		},
	};
}

function gardenStorage() {
	const kept = browserStorage('greenhouse');
	if (localStorage.getItem('greenhouse:seeded') === null) {
		kept.write('Morning round', arrangement([['today', 'map']], ['round'], ['readings']));
		kept.write('Two succulents, side by side', arrangement([['aloe'], ['agave']], [], ['readings']));
		localStorage.setItem('greenhouse:seeded', 'yes');
	}
	return { ...kept, readLast: () => kept.readLast() ?? arrangement([['today', 'plants', 'tour']], ['round'], ['readings']) };
}

/* The shell */

const menuWith = ({ chores, thirsty }) => [
	{
		items: [
			{ title: 'Today', address: at('/'), icon: 'sun', badge: thirsty || null, keywords: 'home start water' },
			{ title: 'Plants', address: at('/plants'), icon: 'leaf', keywords: 'collection species' },
			{ title: 'Map', address: at('/map'), icon: 'map', keywords: 'houses beds' },
			{ title: 'Journal', address: at('/journal'), icon: 'book', keywords: 'notes diary' },
		],
	},
	{
		title: 'Always at hand',
		items: [
			{ title: "Today's round", address: at('/round'), icon: 'round', area: 'right', single: true, badge: chores || null, keywords: 'tasks chores' },
			{ title: 'Readings', address: at('/readings'), icon: 'gauge', area: 'bottom', single: true, keywords: 'temperature humidity light' },
		],
	},
	{
		title: 'This example',
		items: [
			{ title: 'Tour', address: at('/tour'), icon: 'compass', keywords: 'help guide' },
			{ title: 'Look and feel', address: at('/look'), icon: 'look', keywords: 'theme colours dark settings language' },
		],
	},
];

const isDark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (GardenLook.read().mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
const houses = ['palm-house', 'fern-gully', 'desert-house', 'orchid-room', 'alpine-terrace', 'water-garden'];

/** The colours a desktop can be given: accents of the garden, each read from its own style (look.css) */
const desktopColors = ['poppy', 'marigold', 'sunflower', 'lime', 'clover', 'mint', 'kingfisher', 'cornflower', 'crocus', 'wisteria', 'fuchsia', 'coral'].map(id => {
	const sample = document.createElement('i');
	sample.dataset.accent = id;
	document.body.append(sample);
	const style = getComputedStyle(sample);
	const [color, text] = ['--accent', '--accent-ink'].map(name => style.getPropertyValue(name));
	sample.remove();
	return { id, name: id[0].toUpperCase() + id.slice(1), color, text };
});

const dock = createTabbydock(document.getElementById('shell'), {
	home: at('/'),
	scope: at('/'),
	name: 'Fernhollow',
	storage: gardenStorage(),
	icons: { sprite: at('/icons.svg') },
	menu: menuWith({ chores: null, thirsty: null }),
	screens: houses.map(slug => ({ title: slug.replace('-', ' ').replace(/\b\w/g, letter => letter.toUpperCase()), address: at('/plants?house=') + slug, icon: 'leaf', keywords: 'house glasshouse' })),
	search: at('/search.json?q='),
	commands: [
		{ title: 'Light or dark', icon: 'moon', shortcut: 'Own+D', keywords: 'theme mode night', run: () => GardenLook.write({ mode: isDark() ? 'light' : 'dark' }) },
		{ title: 'Water everything that is waiting', icon: 'drop', run: waterAll },
	],
	desktopColors,
	...chosen(),
});

async function waterAll() {
	await fetch(at('/water-all'), { method: 'POST' });
	dock.announce('Everything is watered');
	// The pages that show the plants are loaded again, and the count below follows
	dock.changed(['plants']);
}

/** What is left to do, on the menu */
async function count() {
	const counts = await (await fetch(at('/counts.json'))).json();
	dock.update({ menu: menuWith(counts) });
}

/* The bar: what it is like in the houses, one after another */

const conditions = document.createElement('span');
const thermometer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
thermometer.setAttribute('aria-hidden', 'true');
thermometer.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'));
thermometer.firstChild.setAttribute('href', at('/icons.svg#thermometer'));
dock.status.firstElementChild.append(thermometer, conditions);

let turn = 0;
async function showConditions() {
	const slug = houses[turn++ % houses.length];
	const { warmth, damp } = (await (await fetch(at('/readings.json?house=') + slug)).json()).at(-1);
	const name = slug.replace('-', ' ').replace(/^\w/, letter => letter.toUpperCase());
	conditions.textContent = `${name}: ${warmth.toFixed(1)}°, ${Math.round(damp)}% humidity`;
}

/* The skin for Tabler is a file of its own, there only while it is chosen */

function wearSkin() {
	const isWorn = GardenLook.read().style === 'tabler';
	const skin = document.getElementById('skin');
	if (isWorn && !skin)
		document.head.append(Object.assign(document.createElement('link'), { id: 'skin', rel: 'stylesheet', href: at('/tabbydock/tabbydock.tabler.css') }));
	else if (!isWorn)
		skin?.remove();
}

/* What other pages of the garden ask: the tour, the settings, and any that has changed something */

const TOUR = {
	compare() {
		dock.open(at('/plants/aloe-polyphylla'));
		dock.open(at('/plants/agave-victoriae-reginae'), { split: 'right' });
	},
	fold() {
		dock.open(at('/round'), { area: 'right', single: true });
		dock.run('fold');
	},
	edit: () => dock.open(at('/plants/nelumbo-nucifera/edit')),
	look: () => dock.open(at('/look'), { split: 'right' }),
	popOut() {
		dock.open(at('/plants/nelumbo-nucifera'));
		dock.run('popOut');
	},
};

const isMain = window.name === '';
// Whoever says that something of the garden has changed (a page, this shell, another window), the menu counts again
dock.on('changed', () => void count());
channel.addEventListener('message', ({ data }) => {
	// A window opened from this one hears it too: only one of them answers
	if (!isMain)
		return;
	if (data.do)
		(TOUR[data.do] ?? (() => dock.run(data.do)))();
	if (data.ask === 'state')
		channel.postMessage({ state: dock.state });
});
/** The pages wear the colour of the desktop in front, as the shell does */
function wearDesktop({ desktops }) {
	const { color } = desktops.find(each => each.isCurrent);
	if ((GardenLook.read().desktop ?? null) !== color)
		GardenLook.write({ desktop: color });
}
dock.on('change', state => {
	if (isMain) {
		wearDesktop(state);
		channel.postMessage({ state });
	}
});
window.addEventListener('storage', event => {
	if (event.key === OPTIONS_KEY)
		dock.update(chosen());
	wearSkin();
});

wearSkin();
void count();
if (isMain) {
	void showConditions();
	setInterval(showConditions, 5000);
}
