/** A small application for the browser tests: every kind of page a tab may meet */
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

const PORT = Number(process.env.PORT ?? 4320);

const page = (title: string, body: string): string => `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title><h1>${title}</h1>${body}</html>`;

/** The pages of a second shell, with everything the library has: they include the page's script */
function desk(): Record<string, string> {
	const spoken = (title: string, body: string, head = ''): string => page(title, body).replace('<h1>', head + '<script src="/tabbydock.page.js"></script><h1>');
	return {
		'/desk/': spoken('Home', '<a id="a" href="/desk/a">A</a> <a id="right" data-tabbydock-area="right" href="/desk/b">B, right</a> <a id="split" data-tabbydock-split="right" href="/desk/b">B, beside</a> <input id="typed">'),
		'/desk/a': spoken('A', '<button data-tabbydock-command="Greet the page">Greet</button><script src="/greet.js"></script>', '<meta name="tabbydock-icon" content="star">'),
		'/desk/b': spoken('B', '<a id="a" href="/desk/a">A</a>'),
		'/desk/long': spoken('Long', '<div id="tall">Tall</div><p id="end">End</p>', '<link rel="stylesheet" href="/tall.css">'),
		'/desk/form': spoken('Form', '<form method="post" action="/app/form" data-tabbydock-unsaved><input name="value"><button>Send</button></form>'),
		'/desk/plain': page('Plain', ''),
		'/desk/view': spoken('View', '<a id="a" href="/desk/a">A</a> <a id="own" href="/desk/view?page=2">More</a>'),
		'/desk/post': spoken('Post', '', '<meta name="tabbydock-attention" content="3">'),
		'/desk/login': spoken('Login', '', '<meta name="tabbydock-top">'),
		// Made with the version of the shell's options that its address says
		'/desk/made': spoken('Made', '', '<meta name="tabbydock-refresh" content="MADE">'),
		'/desk/stale': spoken('Stale', '', '<meta name="tabbydock-refresh">'),
		// Shows and says has changed what its address says, under the title it says
		'/desk/data': spoken('DATA_TITLE', '<input id="typed"><button id="tell">Tell</button><script src="/tell.js"></script>', '<meta name="tabbydock-shows" content="DATA_SHOWS"><meta name="tabbydock-changed" content="DATA_CHANGED">'),
		'/desk/own': spoken('Own', '<script src="/own.js"></script>', '<meta name="tabbydock-shows" content="orders">'),
		'/desk/says': spoken('Says', '<button id="say">Say</button><script src="/says.js"></script>'),
	};
}

const PAGES: Record<string, string> = {
	'/app/': page('Home', '<a id="a" href="/app/a">A</a> <a id="b" href="/app/b">B</a> <a id="blank" target="_blank" href="/app/b">B, new window</a> <a id="outside" href="/public">Public</a> <a id="form" href="/app/form">Form</a> <a id="taken" href="/app/a">Taken</a> <a id="focus" href="/app/focus">Focus</a> <svg width="40" height="20"><a id="drawn" href="/app/b"><rect width="40" height="20"/></a></svg><script src="/app.js"></script>'),
	'/app/a': page('A', '<a id="b" href="/app/b">B</a> <a id="moved" href="/app/moved">Moved</a> <a id="part" href="#part">Part</a> <input id="typed"><p id="part">Part</p>'),
	'/app/b': page('B', '<a id="a" href="/app/a">A</a>'),
	'/app/form': page('Form', '<form method="post"><input name="value"><button>Send</button></form>'),
	'/app/saved': page('Saved', ''),
	'/app/focus': page('Focus', '<input id="taker"><script src="/focus.js"></script>'),
	'/public': page('Public', ''),
	...desk(),
	'/still/pages/a': page('A', '<a id="b" href="/still/pages/b">B</a>'),
	'/still/pages/b': page('B', ''),
};
const ASSETS: Record<string, [string, string | URL]> = {
	'/tabbydock.global.js': ['text/javascript', new URL('../../dist/tabbydock.global.js', import.meta.url)],
	'/tabbydock.page.js': ['text/javascript', new URL('../../dist/tabbydock.page.global.js', import.meta.url)],
	'/greet.js': ['text/javascript', 'document.querySelector("button").addEventListener("click", () => document.title = "Greeted");'],
	'/tall.css': ['text/css', '#tall { height: 3000px }'],
	'/desk.js': ['text/javascript', `window.dock = Tabbydock.createTabbydock(document.getElementById("shell"), {
		home: "/desk/", scope: "/desk/", name: "Desk", storage: Tabbydock.browserStorage("someone"),
		menu: [{ items: [{ title: "Home", address: "/desk/", icon: "home" }, { title: "Letter A", address: "/desk/a", badge: 3, keywords: "first" }, { title: "The view", address: "/desk/view", area: "bottom", single: true }] }],
		screens: [{ title: "Hidden screen", address: "/desk/b" }],
		commands: [{ title: "Ring the bell", shortcut: "Own+N", run: () => document.body.dataset.rung = "yes" }],
		search: async query => query === "fail" ? Promise.reject(new Error("no")) : [{ title: "Found " + query, address: "/desk/long" }],
		...window.testOptions });`],
	'/tabbydock.css': ['text/css', new URL('../../dist/tabbydock.css', import.meta.url)],
	'/shell.css': ['text/css', 'body { margin: 0 }'],
	'/app.js': ['text/javascript', 'document.getElementById("taken").addEventListener("click", event => { event.preventDefault(); document.title = "Taken"; });'],
	'/focus.js': ['text/javascript', 'document.getElementById("taker").focus();'],
	'/tell.js': ['text/javascript', 'document.getElementById("tell").addEventListener("click", () => TabbydockPage.changed("orders", "order:7"));'],
	'/own.js': ['text/javascript', 'TabbydockPage.on("changed", names => document.title = "Heard " + names.join(" "));'],
	'/says.js': ['text/javascript', 'document.getElementById("say").addEventListener("click", () => TabbydockPage.refreshShell());'],
};
const SHELL = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Window</title><link rel="stylesheet" href="/shell.css"><link rel="stylesheet" href="/tabbydock.css">
<script src="/tabbydock.global.js" defer></script><body><div data-tabbydock><script type="application/json">{"home":"/app/","scope":"/app/","name":"Test"}</script></div></html>`;

const DESK = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Window</title><link rel="stylesheet" href="/shell.css"><link rel="stylesheet" href="/tabbydock.css">
<script src="/tabbydock.global.js" defer></script><script src="/desk.js" defer></script><body><div id="shell"><p data-tabbydock-status>All well</p></div></html>`;

/** A shell whose options are in the attribute itself, as a template's own escaping writes them */
const WRITTEN = SHELL.replace(/<div data-tabbydock>.*<\/div>/s, '<div data-tabbydock="{&quot;home&quot;:&quot;/app/&quot;,&quot;scope&quot;:&quot;/app/&quot;,&quot;name&quot;:&quot;&lt;/script&gt;&quot;}"></div>');

/** A site of files alone: the shell is one page and each tab's page another, whatever asks for them */
const STILL = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Window</title><link rel="stylesheet" href="/shell.css"><link rel="stylesheet" href="/tabbydock.css">
<script src="/tabbydock.global.js" defer></script><body><div data-tabbydock><script type="application/json">{"home":"/still/pages/a","scope":"/still/pages/","addressBar":"hash"}</script></div></html>`;

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
	const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
	const send = (type: string, content: string | Buffer, status = 200): void => {
		response.writeHead(status, {
			'Content-Type': type + '; charset=utf-8',
			Vary: 'Sec-Fetch-Dest',
			'Content-Security-Policy': "default-src 'self'; frame-src 'self'; frame-ancestors 'self'",
		});
		response.end(content);
	};
	const asset = ASSETS[pathname];
	if (asset)
		send(asset[0], typeof asset[1] === 'string' ? asset[1] : await readFile(asset[1]));
	else if (request.method === 'POST') {
		let body = '';
		for await (const chunk of request)
			body += chunk;
		if (new URLSearchParams(body).get('value')) {
			response.writeHead(303, { Location: '/app/saved' });
			response.end();
		}
		else
			send('text/html', page('Refused', '<a id="a" href="/app/a">A</a>'), 422);
	}
	else if (pathname === '/app/moved') {
		response.writeHead(302, { Location: '/app/b' });
		response.end();
	}
	else if (pathname === '/desk/options.json') {
		// The options of the moment are what the test has put in a cookie: the server keeps nothing between two of them
		const fresh = /(?:^|; )fresh=([^;]*)/.exec(request.headers.cookie ?? '')?.[1];
		if (fresh === undefined)
			send('text/plain', 'No options', 500);
		else
			send('application/json', decodeURIComponent(fresh));
	}
	else if (pathname === '/written')
		send('text/html', WRITTEN);
	else if (pathname === '/desk/made' && request.headers['sec-fetch-dest'] !== 'document')
		send('text/html', PAGES[pathname]!.replace('MADE', (searchParams.get('version') ?? '').replace(/\W/g, '')));
	else if (pathname === '/desk/data' && request.headers['sec-fetch-dest'] !== 'document') {
		const said = (name: string): string => (searchParams.get(name) ?? '').replace(/[^\w: ]/g, '');
		send('text/html', PAGES[pathname]!.replaceAll('DATA_TITLE', said('title')).replace('DATA_SHOWS', said('shows')).replace('DATA_CHANGED', said('changed')));
	}
	else if (pathname === '/still/')
		send('text/html', STILL);
	else if (pathname.startsWith('/still/') && PAGES[pathname])
		send('text/html', PAGES[pathname]);
	else if (!PAGES[pathname])
		send('text/html', page('Not found', ''), 404);
	else
		send('text/html', request.headers['sec-fetch-dest'] !== 'document' || pathname === '/public' || pathname === '/desk/login' ? PAGES[pathname] : pathname.startsWith('/desk/') ? DESK : SHELL);
}

createServer((request, response) => {
	answer(request, response).catch(error => response.destroy(error as Error));
}).listen(PORT);
