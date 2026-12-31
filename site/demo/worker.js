/**
 * The server's part of the showcase, done in the browser: the site has only files, so this service worker answers the
 * archive's addresses as `examples/showcase/server.mjs` does, with the same routes, pages and headers.
 */
import { headersOf } from '../../examples/shared/html.mjs';
import { kept, restore } from '../../examples/showcase/data.mjs';
import { route, shellOf } from '../../examples/showcase/routes.mjs';
import { mount } from '../../examples/showcase/where.mjs';
import shellHtml from '../../examples/showcase/shell.html';
import { DEMO_FILES } from './files.mjs';

const home = new URL('.', self.location);
const base = home.pathname.slice(0, -1);
mount(base);
const SHELL = shellOf(shellHtml);
const FILES = new Set(['worker.js', 'start.js', ...Object.keys(DEMO_FILES)]);

/*
 * A worker is stopped when idle and started again later, so what the forms change is kept in a cache and taken up at
 * each start. The cache is named after the archive as it is written: when that changes, what was kept is of no use.
 */
const KEEPS = 'demo-' + [...kept()].reduce((sum, sign) => (sum * 31 + sign.charCodeAt(0)) >>> 0, 7).toString(36);
const KEPT = new URL('kept.json', home).href;
const taken = (async () => {
	const had = await (await caches.open(KEEPS)).match(KEPT);
	if (had)
		restore(await had.text());
})();
const keep = async () => (await caches.open(KEEPS)).put(KEPT, new Response(kept()));

async function answer(request, url) {
	const headers = headersOf();
	let form = null;
	if (request.method === 'POST') {
		// A form of another site is refused, as the server of the example does
		if (!URL.canParse(request.referrer) || new URL(request.referrer).origin !== home.origin)
			return new Response(null, { status: 403 });
		form = new URLSearchParams(await request.text());
	}
	else if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response(null, { status: 405 });

	await taken;
	// The same rule as on a server: the shell for a document, the page for a frame
	const isShell = request.method === 'GET' && request.destination === 'document';
	const given = isShell ? SHELL : route(decodeURIComponent(url.pathname).slice(base.length), { query: url.searchParams, form });
	if (form)
		await keep();
	const result = typeof given === 'string' ? { html: given } : given ?? { status: 404, html: '<!doctype html><title>Not found</title><h1>Not found</h1>' };
	if (result.redirect)
		return new Response(null, { status: 303, headers: { ...headers, Location: result.redirect } });
	if (result.css !== undefined)
		return new Response(result.css, { headers: { ...headers, 'Content-Type': 'text/css' } });
	if (result.json !== undefined)
		return new Response(JSON.stringify(result.json), { status: result.status ?? 200, headers: { ...headers, 'Content-Type': 'application/json' } });
	return new Response(result.html, { status: result.status ?? 200, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', event => {
	const url = new URL(event.request.url);
	if (url.origin !== home.origin || !url.pathname.startsWith(home.pathname) || FILES.has(url.pathname.slice(home.pathname.length)))
		return;
	event.respondWith(answer(event.request, url));
});

// A newer worker takes over at once, and what older ones kept is cleared: `garden-` is what their caches were called before
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
	for (const name of await caches.keys())
		if (/^(demo|garden)-/.test(name) && name !== KEEPS)
			await caches.delete(name);
	await self.clients.claim();
})()));
