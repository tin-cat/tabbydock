/**
 * The server's part, whole and in one file: who is signed in, the two answers of an address, the policy, and the
 * layouts of each person kept on the server. Run it with `npm run example:server`.
 *
 * It is a shelf of books with a reader for each of two people. The parts an application has to bring are marked with
 * numbers, the same as in docs/server.md.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const BOOKS = {
	alice: ["Alice's Adventures in Wonderland", 'Lewis Carroll', 'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it.'],
	cities: ['A Tale of Two Cities', 'Charles Dickens', 'It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness.'],
	pride: ['Pride and Prejudice', 'Jane Austen', 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.'],
	garden: ['The Secret Garden', 'Frances Hodgson Burnett', 'When Mary Lennox was sent to Misselthwaite Manor to live with her uncle everybody said she was the most disagreeable-looking child ever seen.'],
};
const PEOPLE = { ines: 'Inés', oto: 'Oto' };

/** Who is signed in, by the name of their session; and what each has kept, by person */
const sessions = new Map();
const layouts = new Map(Object.keys(PEOPLE).map(person => [person, { last: null, named: new Map() }]));

const page = (title, body, head = '') => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
${head}<script src="/assets/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/assets/examples.css">
<link rel="stylesheet" href="/assets/books.css">
<main>${body}</main>
</html>`;

const tokenField = session => `<input type="hidden" name="token" value="${session.token}">`;
const shelf = session => page('Shelf', `
<h1>The shelf of ${PEOPLE[session.person]}</h1>
<ul class="shelf">${Object.entries(BOOKS).map(([slug, [title, author]]) => `<li><a class="${slug}" href="/books/${slug}"><strong>${title}</strong><span>${author}</span></a></li>`).join('')}</ul>
<p class="quiet">Open a few and put them in columns, then sign out. The tabs are kept on the server, for ${PEOPLE[session.person]} alone: sign in as the other and the shell is another.</p>
<form method="post" action="/sign-out">${tokenField(session)}<button>Sign out</button></form>`);
const book = ([title, author, text]) => page(title, `<article><h1>${title}</h1><p class="quiet">${author}</p><p class="opening">${text}</p><p><a href="/">Back to the shelf</a></p></article>`);
// 4. A login page in a tab takes the whole browser window: this mark says so
const login = () => page('Sign in', `<h1>Whose shelf?</h1><form method="post" action="/login" class="row">${Object.entries(PEOPLE).map(([person, name]) => `<button class="main" name="person" value="${person}">${name}</button>`).join('')}</form><p class="quiet">An example: there is no password.</p>`, '<meta name="tabbydock-top">\n');

const tabbydockShell = session => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Shelf</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script type="module" src="/assets/shell.js"></script>
<body data-person="${session.person}" data-token="${session.token}"><div id="shell"></div></body>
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
		sessions.set(name, { person, token: randomBytes(24).toString('base64url') });
		return go('/', { 'Set-Cookie': `session=${name}; HttpOnly; SameSite=Lax; Path=/` });
	}
	if (!session)
		return go('/login');

	// 5. The layouts of the person signed in: whose they are is never in the address
	if (pathname === '/layouts' || pathname.startsWith('/layouts/'))
		return answerLayouts(request, response, session, decodeURIComponent(pathname.slice('/layouts/'.length)), body);

	if (request.method === 'POST') {
		if (pathname !== '/sign-out' || !isSame(form.get('token'), session.token))
			return send(403, page('Refused', '<h1>That form is too old</h1><p><a href="/">Back to the shelf</a></p>'));
		sessions.delete(cookie);
		return go('/login');
	}
	const found = Object.hasOwn(BOOKS, pathname.slice('/books/'.length)) ? BOOKS[pathname.slice('/books/'.length)] : null;
	const html = pathname === '/' ? shelf(session) : found && book(found);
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
