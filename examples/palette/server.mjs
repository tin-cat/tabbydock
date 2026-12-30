/**
 * The palette, commands and shortcuts: a drawer of colours. Run it with `npm run example:palette`.
 *
 * What to read: `public/shell.js`, the application's commands and its search; `public/colour.js`, the commands a
 * page offers while its tab is in front; and here, the answer of the search.
 */
import { escape, serve } from '../shared/serve.mjs';

const COLOURS = {
	saffron: ['Saffron', 41, 92, 56], persimmon: ['Persimmon', 17, 84, 56], madder: ['Madder', 354, 62, 44], rosehip: ['Rosehip', 341, 68, 62], heather: ['Heather', 292, 30, 58],
	aubergine: ['Aubergine', 303, 34, 20], indigo: ['Indigo', 238, 46, 36], delft: ['Delft blue', 217, 62, 46], glacier: ['Glacier', 194, 52, 78], lagoon: ['Lagoon', 184, 72, 32],
	verdigris: ['Verdigris', 164, 38, 48], moss: ['Moss', 82, 38, 32], pistachio: ['Pistachio', 88, 46, 74], oat: ['Oat', 38, 40, 86], clay: ['Clay', 20, 34, 52], ink: ['Ink', 226, 34, 14],
};
const colourOf = ([, hue, saturation, light]) => `hsl(${hue} ${saturation}% ${light}%)`;

const page = (title, body, script = '') => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
<script src="/tabbydock/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/examples.css">
<link rel="stylesheet" href="/colours.css">
${script}
<main>${body}</main>
</html>`;

const SHELL = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Colours</title>
<link rel="stylesheet" href="/tabbydock/tabbydock.css">
<link rel="stylesheet" href="/shell.css">
<script type="module" src="/shell.js"></script>
<body><div id="shell"></div></body>
</html>`;

function route(path, { query }) {
	if (path === '/')
		return page('Colours', `
<h1>Sixteen colours and a palette</h1>
<p class="quiet">Press <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> on a Mac) and type the start of a name, or <em>warm</em>, or <em>random</em>. Then open one and press it again: the page in front has commands of its own.</p>
<ul class="drawer">${Object.entries(COLOURS).map(([slug, colour]) => `<li><a href="/${slug}"><svg viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true"><rect width="10" height="10" fill="${colourOf(colour)}"/></svg><span>${colour[0]}</span></a></li>`).join('')}</ul>`);
	if (path === '/search.json') {
		// What the palette asks: a list of results, each with a title and an address
		const wanted = (query.get('q') ?? '').trim().toLowerCase();
		const family = ([, hue, saturation, light]) => (hue < 60 || hue > 320 ? 'warm' : 'cool') + (light > 70 ? ' pale' : light < 25 ? ' dark' : '') + (saturation < 40 ? ' quiet' : ' bright');
		return {
			json: Object.entries(COLOURS)
				.filter(([, colour]) => wanted && `${colour[0]} ${family(colour)}`.toLowerCase().includes(wanted))
				.map(([slug, colour]) => ({ title: colour[0], detail: family(colour), icon: colourOf(colour), address: '/' + slug })),
		};
	}
	const colour = COLOURS[path.slice(1)];
	return colour ? page(colour[0], `
<h1>${escape(colour[0])}</h1>
<p class="value" role="status"></p>
<div class="row"><button type="button" data-do="lighter">Lighter</button><button type="button" data-do="darker">Darker</button><button type="button" data-do="across">Across the wheel</button><button type="button" data-do="copy">Copy its value</button></div>
<ol class="steps" aria-label="From dark to light"></ol>`, `<script src="/colour.js" defer data-hue="${colour[1]}" data-saturation="${colour[2]}" data-light="${colour[3]}"></script>`) : null;
}

const here = path => new URL(path, import.meta.url);
serve({
	name: 'The palette and commands', port: 4312, shell: () => SHELL, route,
	files: { '/shell.js': here('public/shell.js'), '/shell.css': here('public/shell.css'), '/colour.js': here('public/colour.js'), '/colours.css': here('public/colours.css'), '/examples.css': here('../shared/examples.css') },
});
