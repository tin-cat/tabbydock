/**
 * Tabs that know when another tab has changed what they show: the orders of a bakery. Run it with
 * `npm run example:changed`.
 *
 * What to read: page() below, where the two marks are written. `tabbydock-shows` says what a page shows, by names the
 * application makes up (`orders`, `order:2`). `tabbydock-changed` is in the page that follows a form, and says what
 * that form has changed. The shell loads again the tabs that show it, and no page asks the server anything to find
 * out. `public/board.js` is the other way to hear it: a page that draws itself again, with nothing loaded.
 */
import { escape, serve } from '../shared/serve.mjs';

const STATES = ['Waiting', 'In the oven', 'Ready'];
const orders = [
	{ what: 'Two rye loaves', who: 'The corner café', state: 1, note: 'Sliced, please.' },
	{ what: 'Forty buns', who: 'The school fair', state: 0, note: '' },
	{ what: 'A walnut bread', who: 'Number nine', state: 2, note: 'They come for it after six.' },
	{ what: 'Six baguettes', who: 'The sailing club', state: 0, note: '' },
];

/**
 * What a form has changed, kept until the page that follows it is made: said once, and not again when that page is
 * loaded another time. An application with sessions keeps this where it keeps its messages for the next page.
 */
const news = new Map();
let last = 0;
function keep(names) {
	// Those never asked for are not kept for ever
	if (news.size >= 100)
		news.delete(news.keys().next().value);
	news.set(String(++last), names);
	return last;
}
function take(id) {
	const names = news.get(id) ?? [];
	news.delete(id);
	return names;
}

const page = (title, body, { shows = [], changed = [], script = '' } = {}) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
<!-- What this page shows: when another tab changes one of these, the shell loads this one again -->
<meta name="tabbydock-shows" content="${shows.join(' ')}">
${changed.length ? `<!-- What the form that led here has changed -->
<meta name="tabbydock-changed" content="${changed.join(' ')}">` : ''}
<script src="/tabbydock/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/examples.css">
<link rel="stylesheet" href="/oven.css">
${script}
<main>${body}</main>
</html>`;

const SHELL = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>The oven</title>
<link rel="stylesheet" href="/tabbydock/tabbydock.css">
<link rel="stylesheet" href="/shell.css">
<script type="module" src="/shell.js"></script>
<body><div id="shell"></div></body>
</html>`;

const state = order => `<span class="state state-${order.state}">${STATES[order.state]}</span>`;
const count = () => STATES.map((name, index) => ({ name, count: orders.filter(order => order.state === index).length }));

function route(path, { query, form }) {
	const number = Number(/^\/orders\/(\d{1,3})$/.exec(path)?.[1] ?? -1);
	const order = orders[number];
	if (form && order) {
		if (form.has('state'))
			order.state = Math.min(STATES.length - 1, Math.max(0, Math.trunc(Number(form.get('state'))) || 0));
		if (form.has('note'))
			order.note = form.get('note').slice(0, 500);
		// The list and the board show every order, and this order's own pages show this one
		return { redirect: `${path}?said=${keep(['orders', 'order:' + number])}` };
	}
	if (form)
		return null;
	if (path === '/')
		return page('Orders', `
<h1>Orders</h1>
<p class="quiet">Change an order in the tab beside this one: this list and the board follow, though nothing on this page asks. Then type a note in an order, do not keep it, and change that order from another tab (open one with <kbd>Ctrl</kbd> held, <kbd>⌘</kbd> on a Mac): the tab you were writing in is left as it is, and marked as out of date.</p>
<ul class="orders">${orders.map((each, index) => `<li><a href="/orders/${index}"><strong>${escape(each.what)}</strong><span>${escape(each.who)}</span></a>${state(each)}</li>`).join('')}</ul>`, { shows: ['orders'] });
	if (path === '/board')
		return page('Board', `
<h1>Board</h1>
<dl class="board">${count().map(each => `<div><dt>${each.name}</dt><dd data-count>${each.count}</dd></div>`).join('')}</dl>
<p class="quiet" role="status">This page was loaded once. It hears what changes, and draws its numbers again by itself.</p>`, { shows: ['orders'], script: '<script src="/board.js" defer></script>' });
	if (path === '/board.json')
		return { json: count().map(each => each.count) };
	return order ? page(order.what, `
<h1>${escape(order.what)}</h1>
<p class="quiet">For ${escape(order.who)}. ${state(order)}</p>
<form method="post" class="row">${STATES.map((name, index) => `<button name="state" value="${index}"${index === order.state ? ' class="main" aria-pressed="true"' : ''}>${name}</button>`).join('')}</form>
<!-- With something typed in it and not kept, this tab is not loaded again: it is marked as out of date -->
<form method="post" data-tabbydock-unsaved>
	<label>Note<textarea name="note" rows="4" maxlength="500">${escape(order.note)}</textarea></label>
	<button>Keep the note</button>
</form>`, { shows: ['order:' + number], changed: take(query.get('said')) }) : null;
}

const here = path => new URL(path, import.meta.url);
serve({
	name: 'Tabs that know what changed', port: 4316, shell: () => SHELL, route,
	files: { '/shell.js': here('public/shell.js'), '/board.js': here('public/board.js'), '/oven.css': here('public/oven.css'), '/shell.css': here('public/shell.css'), '/examples.css': here('../shared/examples.css') },
});
