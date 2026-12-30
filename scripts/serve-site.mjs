/**
 * Serves dist-site/ at a local address, as a host of files does: a folder answers with its index.html, and an address
 * with no file answers with 404.html. No header is added, since such a host adds none.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';

const ROOT = new URL('../dist-site/', import.meta.url);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webm': 'video/webm', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };

/** The file an address is for, or null when it would be out of the site's folder */
function fileOf(path) {
	const file = new URL('.' + (path.endsWith('/') ? path + 'index.html' : path), ROOT);
	return file.pathname.startsWith(ROOT.pathname) ? file : null;
}

const port = Number(process.env.PORT ?? 4340);
createServer(async (request, response) => {
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		response.writeHead(405).end();
		return;
	}
	const file = fileOf(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
	try {
		const content = await readFile(file ?? '');
		response.writeHead(200, { 'Content-Type': TYPES[extname(file.pathname)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(content);
	}
	catch {
		// While the site is being built again its own page for this may be missing too
		const missing = await readFile(new URL('404.html', ROOT)).catch(() => 'Not found');
		response.writeHead(404, { 'Content-Type': TYPES['.html'] }).end(missing);
	}
}).listen(port, () => console.log(`The site: http://localhost:${port}`));
