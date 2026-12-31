/**
 * The server's part, whole and in one file: who is signed in, the two answers of an address, the policy, the
 * layouts of each person kept on the server, and a menu and a language that change while the shell is open. Run it
 * with `npm run example:server`.
 *
 * It is a shelf of books with a reader for each of two people. The parts an application has to bring are marked with
 * numbers, the same as in docs/server.md.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { escape } from '../shared/html.mjs';

const BOOKS = {
	alice: ["Alice's Adventures in Wonderland", 'Lewis Carroll', 'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it.'],
	cities: ['A Tale of Two Cities', 'Charles Dickens', 'It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness.'],
	pride: ['Pride and Prejudice', 'Jane Austen', 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.'],
	garden: ['The Secret Garden', 'Frances Hodgson Burnett', 'When Mary Lennox was sent to Misselthwaite Manor to live with her uncle everybody said she was the most disagreeable-looking child ever seen.'],
};
const PEOPLE = { ines: 'Inés', oto: 'Oto' };
/** The words of the pages and of the shell, in the two languages a person can read in */
const WORDS = {
	en: { shelf: 'Shelf', shelfOf: 'The shelf of', lists: 'Your lists', newList: 'A new list', add: 'Add it', other: 'Leer en español', signOut: 'Sign out', search: 'Search', empty: 'Nothing in this list yet.', hint: 'Open a few and put them in columns, then sign out: the tabs are kept on the server, for you alone. Add a list and it is in the menu at once; read in Spanish and the menu follows, with no tab closed.' },
	es: { shelf: 'Estante', shelfOf: 'El estante de', lists: 'Tus listas', newList: 'Una lista nueva', add: 'Añadirla', other: 'Read in English', signOut: 'Salir', search: 'Buscar', empty: 'Todavía no hay nada en esta lista.', hint: 'Abre unos cuantos y ponlos en columnas, luego sal: las pestañas se guardan en el servidor, solo para ti. Añade una lista y aparece en el menú al momento; lee en inglés y el menú lo sigue, sin cerrar ninguna pestaña.' },
};

/** Who is signed in, by the name of their session; and what each has kept, by person */
const sessions = new Map();
const layouts = new Map(Object.keys(PEOPLE).map(person => [person, { last: null, named: new Map() }]));

/**
 * 6. What the shell is made with that can change while it is open: the menu, which has the person's lists, and the
 * words, which are in their language. Its version is another whenever any of it is, and the pages carry it.
 */
function changeable(session) {
	const words = WORDS[session.language];
	const options = {
		name: words.shelf,
		menu: [
			{ items: [{ title: words.shelf, address: '/' }] },
			...(session.lists.length ? [{ title: words.lists, items: session.lists.map((title, index) => ({ title, address: '/lists/' + index })) }] : []),
		],
		texts: { search: words.search },
		// What the pages were made with: when it is another, the shell loads them again
		pagesVersion: session.language,
	};
	return { ...options, version: createHash('sha256').update(JSON.stringify(options)).digest('hex').slice(0, 12) };
}

/**
 * 6. What the shell's own document has that is no option of the shell: its language, and the words of the parts we
 * fill. It goes in the same answer, under a name that `shell.js` takes out before the shell has the rest.
 */
const own = session => ({ lang: session.language, brand: WORDS[session.language].shelfOf + ' ' + PEOPLE[session.person] });

const page = (title, body, head = '', lang = 'en') => `<!doctype html>
<html lang="${lang}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
${head}<script src="/assets/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/assets/examples.css">
<link rel="stylesheet" href="/assets/books.css">
<main>${body}</main>
</html>`;

const tokenField = session => `<input type="hidden" name="token" value="${session.token}">`;
/** 6. Every page says which version of the shell's options it was made with */
const versionOf = session => `<meta name="tabbydock-refresh" content="${changeable(session).version}">`;
const shelf = (session, words = WORDS[session.language]) => page(words.shelf, `
<h1>${words.shelfOf} ${PEOPLE[session.person]}</h1>
<ul class="shelf">${Object.entries(BOOKS).map(([slug, [title, author]]) => `<li><a class="${slug}" href="/books/${slug}"><strong>${title}</strong><span>${author}</span></a></li>`).join('')}</ul>
<p class="quiet">${words.hint}</p>
<form method="post" action="/lists" class="row">${tokenField(session)}<input name="title" required maxlength="40" aria-label="${words.newList}" placeholder="${words.newList}"><button>${words.add}</button></form>
<form method="post" action="/language" class="row">${tokenField(session)}<button>${words.other}</button><button formaction="/sign-out">${words.signOut}</button></form>`, versionOf(session), session.language);
const book = ([title, author, text], session) => page(title, `<article><h1>${title}</h1><p class="quiet">${author}</p><p class="opening">${text}</p><p><a href="/">${WORDS[session.language].shelf}</a></p></article>`, versionOf(session), session.language);
// What a person wrote is escaped wherever it is shown
const list = (title, session) => page(escape(title), `<h1>${escape(title)}</h1><p class="quiet">${WORDS[session.language].empty}</p>`, versionOf(session), session.language);
// 4. A login page in a tab takes the whole browser window: this mark says so
const login = () => page('Sign in', `<h1>Whose shelf?</h1><form method="post" action="/login" class="row">${Object.entries(PEOPLE).map(([person, name]) => `<button class="main" name="person" value="${person}">${name}</button>`).join('')}</form><p class="quiet">An example: there is no password.</p>`, '<meta name="tabbydock-top">\n');

const tabbydockShell = session => `<!doctype html>
<html lang="${own(session).lang}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Shelf</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script type="module" src="/assets/shell.js"></script>
<body data-person="${session.person}" data-token="${session.token}" data-options="${escape(JSON.stringify(changeable(session)))}"><div id="shell"><p data-tabbydock-brand><span class="tabbydock-rail-title">${own(session).brand}</span></p></div></body>
</html>`;

const assets = Object.fromEntries([
	...['tabbydock.js', 'tabbydock.page.global.js', 'tabbydock.css'].map(name => [name, '../../dist/' + name]), ['examples.css', '../shared/examples.css'],
	...['shell.js', 'shell.css', 'books.css'].map(name => [name, 'public/' + name]),
].map(([name, path]) => ['/assets/' + name, new URL(path, import.meta.url)]));

const isSame = (one, other) => typeof one === 'string' && one.length === other.length && timingSafeEqual(Buffer.from(one), Buffer.from(other));

async function answer(request, response) {
	const { pathname } = new URL(request.url, 'http://localhost');
	const asset = assets[pathname];
	if (asset) {
		response.writeHead(200, { 'Content-Type': pathname.endsWith('.css') ? 'text/css' : 'text/javascript' }).end(await readFile(asset));
		return;
	}
	const send = (status, body, headers = {}) => response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers }).end(body);
	const go = (address, headers = {}) => response.writeHead(303, { Location: address, ...headers }).end();

	// 1. One address has two answers: whatever keeps them must keep them apart
	response.setHeader('Vary', 'Sec-Fetch-Dest');
	// 2. The pages are framed by this site and frame only this site
	response.setHeader('Content-Security-Policy', "default-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
	response.setHeader('Cache-Control', 'no-store');

	const cookie = /(?:^|; )session=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1];
	const session = sessions.get(cookie);
	const body = ['POST', 'PUT', 'DELETE'].includes(request.method) ? await readBody(request) : '';
	const form = new URLSearchParams(request.method === 'POST' ? body : '');

	// 3. Who may see it is decided first, as without a shell
	if (pathname === '/login') {
		// No session yet, so no token: a form of another site is known by what the browser says of it
		if (request.method !== 'POST')
			return send(200, login());
		const person = form.get('person');
		if (!Object.hasOwn(PEOPLE, person) || request.headers['sec-fetch-site'] !== 'same-origin')
			return send(400, login());
		const name = randomBytes(24).toString('base64url');
		sessions.set(name, { person, token: randomBytes(24).toString('base64url'), language: 'en', lists: [] });
		return go('/', { 'Set-Cookie': `session=${name}; HttpOnly; SameSite=Lax; Path=/` });
	}
	if (!session)
		return go('/login');

	// 5. The layouts of the person signed in: whose they are is never in the address
	if (pathname === '/layouts' || pathname.startsWith('/layouts/'))
		return answerLayouts(request, response, session, decodeURIComponent(pathname.slice('/layouts/'.length)), body);

	// 6. The options of the moment, for a shell that a page has told they are stale
	if (pathname === '/shell.json')
		return response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ...changeable(session), own: own(session) }));

	if (request.method === 'POST') {
		if (!isSame(form.get('token'), session.token))
			return send(403, page('Refused', '<h1>That form is too old</h1><p><a href="/">Back to the shelf</a></p>'));
		// 6. Neither of these tells the shell anything: the page that comes back has another version, and that is all
		const title = (form.get('title') ?? '').trim().slice(0, 40);
		if (pathname === '/lists' && title && session.lists.length < 8)
			session.lists.push(title);
		else if (pathname === '/language')
			session.language = session.language === 'en' ? 'es' : 'en';
		else if (pathname === '/sign-out') {
			sessions.delete(cookie);
			return go('/login');
		}
		return go('/');
	}
	const found = Object.hasOwn(BOOKS, pathname.slice('/books/'.length)) ? BOOKS[pathname.slice('/books/'.length)] : null;
	const listed = /^\/lists\/(\d)$/.exec(pathname)?.[1];
	const html = pathname === '/' ? shelf(session) : found ? book(found, session) : session.lists[listed] !== undefined && list(session.lists[listed], session);
	if (!html)
		return send(404, page('Not found', '<h1>No such book</h1><p><a href="/">Back to the shelf</a></p>'));
	// 1. The shell when a document is loaded, the page for a frame and for whatever does not say
	send(200, request.headers['sec-fetch-dest'] === 'document' ? tabbydockShell(session) : html);
}

function answerLayouts(request, response, session, name, body) {
	const { named } = layouts.get(session.person);
	const own = layouts.get(session.person);
	const send = (status, value) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value ?? null));
	if (request.method === 'GET')
		return send(200, name === '' ? [...named.keys()] : name === 'last' ? own.last : named.get(name.slice('named/'.length)));
	if (!isSame(request.headers['x-token'], session.token))
		return send(403);
	const isNamed = name.startsWith('named/') && name.length > 'named/'.length && name.length <= 'named/'.length + 80;
	if (request.method === 'DELETE' && isNamed)
		named.delete(name.slice('named/'.length));
	else if (request.method === 'PUT' && name === 'last')
		own.last = JSON.parse(body);
	else if (request.method === 'PUT' && isNamed && (named.size < 50 || named.has(name.slice('named/'.length))))
		named.set(name.slice('named/'.length), JSON.parse(body));
	else
		return send(400);
	send(200);
}

/** No more than a layout takes: whatever is longer is not one */
async function readBody(request) {
	let body = '';
	for await (const chunk of request) {
		body += chunk;
		if (body.length > 200_000)
			throw new Error('Too long a request');
	}
	return body;
}

const port = Number(process.env.PORT ?? 4314);
createServer((request, response) => {
	answer(request, response).catch(error => {
		console.error(error);
		response.writeHead(500).end();
	});
}).listen(port, () => console.log('The server\'s part: http://localhost:' + port));
