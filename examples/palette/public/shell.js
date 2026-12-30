import { createTabbydock } from '/tabbydock/tabbydock.js';

const COLOURS = ['saffron', 'persimmon', 'madder', 'rosehip', 'heather', 'aubergine', 'indigo', 'delft', 'glacier', 'lagoon', 'verdigris', 'moss', 'pistachio', 'oat', 'clay', 'ink'];

/** The names of icons are the application's: here they are colours, drawn as a drop of each */
function dropOf(colour) {
	const drop = document.createElement('span');
	drop.className = 'drop';
	drop.style.background = colour;
	return drop;
}

const dock = createTabbydock(document.getElementById('shell'), {
	home: '/',
	name: 'Colours',
	icons: dropOf,
	// The palette adds what was typed, and expects a list in JSON
	search: '/search.json?q=',
	commands: [
		{
			title: 'Open a random colour',
			keywords: 'surprise any',
			shortcut: 'Own+R',
			run: () => dock.open('/' + COLOURS[Math.floor(Math.random() * COLOURS.length)]),
		},
		{
			title: 'Put two random colours side by side',
			keywords: 'compare pair',
			shortcut: 'Own+Shift+R',
			run() {
				const [one, other] = COLOURS.toSorted(() => Math.random() - 0.5);
				dock.open('/' + one);
				dock.open('/' + other, { split: 'right' });
			},
		},
	],
	// Any of the shell's own keys may be another, or none
	shortcuts: { newTab: 'Own+N' },
});

// The first time, the palette is what there is to see
dock.run('palette');
