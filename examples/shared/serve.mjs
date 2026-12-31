/**
 * The server the examples share, but for `smallest` and `server`, which show the same in full in a file of their own.
 *
 * All that Tabbydock asks of a server is in answer(): an address is answered with the shell when the browser is
 * loading a document, and with the page alone when it is loading a frame.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { headersOf } from './html.mjs';

const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg' };
const DIST = new URL('../../dist/', import.meta.url);

export { escape, json } from './html.mjs';

/**
 * - `shell()`: the HTML of the shell.
 * - `route(path, { query, form })`: the answer to an address: a page's HTML; `{ redirect }`, `{ json }` or `{ css }`; with a
 *   `status` if it is not 200; or nothing, for a page that is not there.
 * - `policy`: what the content security policy says besides what every example's does.
 * - `files`: addresses that are files, besides those of the library under `/tabbydock/`.
 */
export function serve({ name, port, shell, route, files = {}, policy = '' }) {
	async function answer(request, response) {
		const url = new URL(request.url, 'http://localhost');
		const path = decodeURIComponent(url.pathname);

		// Only these names, so that no address reaches another file
		const built = /^\/tabbydock\/(tabbydock(\.page)?(\.global)?\.js|tabbydock(\.tabler)?\.css)$/.exec(path);
		const file = built ? new URL(built[1], DIST) : files[path];
		if (file) {
			response.setHeader('Content-Type', TYPES[extname(file.pathname)]);
			// Asked for each time, so that a change to an example is seen on the next load
			response.setHeader('Cache-Control', 'no-cache');
			response.end(await readFile(file));
			return;
		}

		let form = null;
		if (request.method === 'POST') {
			// A form of another site is refused. An application with sessions checks its own tokens here
			if (request.headers['sec-fetch-site'] !== 'same-origin') {
				response.writeHead(403).end();
				return;
			}
			form = new URLSearchParams(await readBody(request));
		}
		else if (request.method !== 'GET' && request.method !== 'HEAD') {
			response.writeHead(405).end();
			return;
		}

		for (const [name, value] of Object.entries(headersOf(policy)))
			response.setHeader(name, value);

		const isShell = request.method === 'GET' && request.headers['sec-fetch-dest'] === 'document';
		const given = isShell ? shell() : await route(path, { query: url.searchParams, form });
		const result = typeof given === 'string' ? { html: given } : given ?? { status: 404, html: '<!doctype html><title>Not found</title><h1>Not found</h1>' };
		if (result.redirect)
			response.writeHead(303, { Location: result.redirect }).end();
		else if (result.css !== undefined)
			response.writeHead(200, { 'Content-Type': 'text/css' }).end(result.css);
		else if (result.json !== undefined)
			response.writeHead(result.status ?? 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result.json));
		else
			response.writeHead(result.status ?? 200, { 'Content-Type': 'text/html; charset=utf-8' }).end(result.html);
	}

	const listening = Number(process.env.PORT ?? port);
	createServer((request, response) => {
		answer(request, response).catch(error => {
			console.error(error);
			response.writeHead(500).end();
		});
	}).listen(listening, () => console.log(`${name}: http://localhost:${listening}`));
}

async function readBody(request) {
	let body = '';
	for await (const chunk of request) {
		body += chunk;
		if (body.length > 100_000)
			throw new Error('Too long a form');
	}
	return body;
}
