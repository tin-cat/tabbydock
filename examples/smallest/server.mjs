/**
 * The smallest shell: three pages of a server, shown as tabs. Run it with `npm run example:smallest`.
 *
 * All that Tabbydock asks of a server is in answer(): the same address is answered with the shell when the browser
 * is loading a document, and with the page alone when it is loading a frame.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const NOTES = {
	'/': ['Notes', '<p>Hold Ctrl (Cmd on a Mac) and choose one: it opens in a tab of this window.</p><ul><li><a href="/tea">Tea</a></li><li><a href="/bread">Bread</a></li></ul>'],
	'/tea': ['Tea', '<p>Four minutes, and a warm pot.</p><p><a href="/bread">Bread</a> goes with it.</p>'],
	'/bread': ['Bread', '<p>Flour, water, salt and a night to rise.</p><p><a href="/">All the notes</a></p>'],
};
const FILES = { '/assets/tabbydock.global.js': 'text/javascript', '/assets/tabbydock.css': 'text/css' };
const STYLES = {
	'/assets/shell.css': 'body { margin: 0 }',
	'/assets/page.css': `:root { color-scheme: light dark }
body { max-width: 34rem; margin: 0 auto; padding: 12vh 2rem; font: 1.25rem/1.6 "Iowan Old Style", Palatino, P052, Georgia, serif; color: light-dark(#26231d, #ece6da); background: light-dark(#fffdf7, #1b1e25) }
h1 { margin: 0 0 1rem; font-size: 3.5rem; line-height: 1; letter-spacing: -0.02em }
a { color: light-dark(#5d5494, #a79fe0); text-underline-offset: 0.2em }`,
};

const page = (title, body) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${title}</title>
<link rel="stylesheet" href="/assets/page.css">
<h1>${title}</h1>
${body}
</html>`;

const tabbydockShell = () => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Notes</title>
<link rel="stylesheet" href="/assets/shell.css">
<link rel="stylesheet" href="/assets/tabbydock.css">
<script src="/assets/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock>
	<script type="application/json">{ "home": "/", "name": "Smallest" }</script>
</div>
</html>`;

async function answer(request, response) {
	const { pathname } = new URL(request.url, 'http://localhost');
	if (pathname in FILES) {
		response.setHeader('Content-Type', FILES[pathname]);
		response.end(await readFile(new URL('../../dist/' + pathname.slice('/assets/'.length), import.meta.url)));
		return;
	}
	if (pathname in STYLES) {
		response.setHeader('Content-Type', 'text/css');
		response.end(STYLES[pathname]);
		return;
	}

	response.setHeader('Content-Type', 'text/html; charset=utf-8');
	// One address has two answers: whatever keeps them must keep them apart
	response.setHeader('Vary', 'Sec-Fetch-Dest');
	// The pages are framed by this site and frame only this site
	response.setHeader('Content-Security-Policy', "default-src 'self'; frame-src 'self'; frame-ancestors 'self'");
	const note = NOTES[pathname];
	if (!note) {
		response.statusCode = 404;
		response.end(page('Not found', '<p><a href="/">All the notes</a></p>'));
	}
	else if (request.headers['sec-fetch-dest'] === 'document')
		response.end(tabbydockShell());
	else
		response.end(page(...note));
}

const port = Number(process.env.PORT ?? 4310);
createServer((request, response) => {
	answer(request, response).catch(error => {
		console.error(error);
		response.statusCode = 500;
		response.end();
	});
}).listen(port, () => console.log('The smallest shell: http://localhost:' + port));
