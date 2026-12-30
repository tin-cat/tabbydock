import { browserStorage, createTabbydock } from '/tabbydock/tabbydock.js';

const TITLES = { '/': 'Planets', '/sizes': 'To scale', '/years': 'Years', '/earth': 'Earth', '/mars': 'Mars', '/jupiter': 'Jupiter', '/saturn': 'Saturn' };

/**
 * A layout written by hand, in the shape the shell saves its own. What is left out is as usual, and what makes no
 * sense is put right when it is read. Each area is given as columns, and each column as the addresses of its tabs.
 */
function layout({ main, right = [], bottom = [] }) {
	const columns = { main, right, bottom };
	const id = address => 'tab' + address.slice(1);
	const place = area => columns[area].map((tabs, index) => ({ id: area + index, tabs: tabs.map(id), shown: id(tabs[0]), size: 1 }));
	return {
		version: 1,
		tabs: Object.values(columns).flat(2).map(address => ({ id: id(address), title: TITLES[address], history: [address], position: 0 })),
		layout: {
			main: { columns: place('main') },
			sides: [{ side: 'bottom', columns: place('bottom'), size: 290 }, { side: 'right', columns: place('right'), size: 300 }],
			mainPane: 'main0',
			focusedPane: 'main0',
		},
	};
}

const kept = browserStorage('solar-system');
const storage = {
	...kept,
	// What someone finds the first time
	readLast: () => kept.readLast() ?? layout({ main: [['/']], right: [['/years']], bottom: [['/sizes']] }),
};
if ((await storage.list()).length === 0) {
	storage.write('Neighbours', layout({ main: [['/earth'], ['/mars']], bottom: [['/sizes']] }));
	storage.write('Giants', layout({ main: [['/jupiter'], ['/saturn']], right: [['/years']] }));
}

createTabbydock(document.getElementById('shell'), { home: '/', name: 'Planets', storage });
