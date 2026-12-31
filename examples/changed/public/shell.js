import { browserStorage, createTabbydock } from '/tabbydock/tabbydock.js';

/** What someone finds the first time: the list, an order beside it, and the board on the right */
const column = (id, tab) => ({ id, tabs: [tab], shown: tab, size: 1 });
const first = {
	version: 1,
	tabs: [
		{ id: 'orders', title: 'Orders', history: ['/'], position: 0 },
		{ id: 'order', title: 'Two rye loaves', history: ['/orders/0'], position: 0 },
		{ id: 'board', title: 'Board', history: ['/board'], position: 0 },
	],
	layout: {
		main: { columns: [column('main0', 'orders'), column('main1', 'order')] },
		sides: [{ side: 'right', columns: [column('right0', 'board')], size: 280 }],
		mainPane: 'main0',
		focusedPane: 'main0',
	},
};

const kept = browserStorage('oven');
const dock = createTabbydock(document.getElementById('shell'), {
	home: '/', name: 'The oven',
	storage: { ...kept, readLast: () => kept.readLast() ?? first },
});

// The shell can be told too, by whatever knows: a message from the server, a timer, another part of the application.
// Here, what any page says is written in the console, to see the names go by.
dock.on('changed', names => console.info('Changed:', names.join(' ')));
