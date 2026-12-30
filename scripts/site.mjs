/**
 * Builds the project's website in dist-site/, from files alone, for a host with no server of its own:
 *
 * - `/`: the home page, an ordinary page. From `site/home.html`.
 * - `/docs/`: the documentation in a Tabbydock shell, and `/docs/pages/`, its pages, made from the Markdown files
 *   of the repository.
 * - `/demo/`: the showcase of `examples/showcase`, whose server's part is done by a service worker.
 *
 * `npm run build` goes first: the site uses the library as built. SITE_URL is where it will be, when not at
 * https://tabbydock.tin.cat/.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { build } from 'esbuild';
import { Marked } from 'marked';
import { codeToTokensWithThemes } from 'shiki';
import { DEMO_FILES } from '../site/demo/files.mjs';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('dist-site/', ROOT);
const REPOSITORY = 'https://github.com/tin-cat/tabbydock';
/** Names shiki has another name for */
const LANGUAGES = { django: 'jinja' };

/**
 * The pages of the documentation, in the order of the menu. `source` is a file of the repository; `to` is where it goes
 * under /docs/pages/; `title` is how the menu calls it.
 */
export const PAGES = [
	{ section: 'Start', title: 'Overview', icon: 'compass', source: 'docs/README.md', to: 'index.html' },
	{ section: 'Start', title: 'Getting started', icon: 'flag', source: 'docs/getting-started.md', to: 'getting-started.html' },
	{ section: 'Start', title: 'Examples', icon: 'shapes', source: 'examples/README.md', to: 'examples.html' },
	{ section: 'Start', title: 'With an AI assistant', icon: 'spark', source: 'docs/ai.md', to: 'ai.html' },
	{ section: 'Your server', title: 'The server\'s part', icon: 'server', source: 'docs/server.md', to: 'server.html' },
	{ section: 'Your server', title: 'Symfony', icon: 'recipe', source: 'docs/frameworks/symfony.md', to: 'frameworks/symfony.html' },
	{ section: 'Your server', title: 'Laravel', icon: 'recipe', source: 'docs/frameworks/laravel.md', to: 'frameworks/laravel.html' },
	{ section: 'Your server', title: 'Plain PHP', icon: 'recipe', source: 'docs/frameworks/php.md', to: 'frameworks/php.html' },
	{ section: 'Your server', title: 'Django', icon: 'recipe', source: 'docs/frameworks/django.md', to: 'frameworks/django.html' },
	{ section: 'Your server', title: 'Rails', icon: 'recipe', source: 'docs/frameworks/rails.md', to: 'frameworks/rails.html' },
	{ section: 'Your server', title: 'Express', icon: 'recipe', source: 'docs/frameworks/express.md', to: 'frameworks/express.html' },
	{ section: 'Your server', title: 'ASP.NET Core', icon: 'recipe', source: 'docs/frameworks/aspnet-core.md', to: 'frameworks/aspnet-core.html' },
	{ section: 'Your server', title: 'Spring Boot', icon: 'recipe', source: 'docs/frameworks/spring-boot.md', to: 'frameworks/spring-boot.html' },
	{ section: 'The shell', title: 'Options and functions', icon: 'sliders', source: 'docs/options.md', to: 'options.html' },
	{ section: 'The shell', title: 'What a page can say', icon: 'page', source: 'docs/pages.md', to: 'pages.html' },
	{ section: 'The shell', title: 'Layouts', icon: 'layout', source: 'docs/layouts.md', to: 'layouts.html' },
	{ section: 'The shell', title: 'Shortcuts', icon: 'keys', source: 'docs/shortcuts.md', to: 'shortcuts.html' },
	{ section: 'The shell', title: 'Theming', icon: 'palette', source: 'docs/theming.md', to: 'theming.html' },
	{ section: 'The shell', title: 'Security', icon: 'shield', source: 'docs/security.md', to: 'security.html' },
	{ section: 'The project', title: 'Changelog', icon: 'clock', source: 'CHANGELOG.md', to: 'changelog.html' },
];

/** The code the home page shows */
const HOME_CODE = {
	shell: `<link rel="stylesheet" href="/assets/tabbydock.css">
<script src="/assets/tabbydock.global.js" defer></script>

<div data-tabbydock>
  <script type="application/json">{
    "home": "/",
    "menu": [{ "items": [
      { "title": "Orders", "address": "/orders" },
      { "title": "Clients", "address": "/clients" }
    ] }]
  }</script>
</div>`,
	rule: `const asked = request.headers['sec-fetch-dest'];

if (request.method === 'GET' && asked === 'document')
  send(theShell);    // the same for every address
else
  send(thePage);     // as you always did`,
};

export const escape = text => String(text).replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);

/** The id GitHub gives a heading, so that the links of the Markdown files lead to the same places here */
export const idOf = heading => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

/** The file of the repository that [path], written in the file [source], names. Throws when there is none */
function fileOf(path, source, exists = name => existsSync(new URL(name, ROOT))) {
	const file = posix.normalize(posix.join(posix.dirname(source), path));
	if (file.startsWith('..') || !exists(file))
		throw new Error(`${source} links to ${path}, which is not there`);
	return file;
}

/**
 * Where a link written in the file [source] leads on the site: to another page of the documentation, written from
 * the page at [from]; to the repository, for a file that is no page; or where it said, for another site's or a place
 * in the same page. Throws when it leads to nothing.
 */
export function linkOf(href, source, from, pages = PAGES, exists = path => existsSync(new URL(path, ROOT))) {
	if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#'))
		return href;
	const [path, place = ''] = href.split('#');
	const file = fileOf(path, source, exists);
	const page = pages.find(each => each.source === file);
	if (!page)
		return `${REPOSITORY}/blob/main/${file}${place && '#' + place}`;
	return (posix.relative(posix.dirname(from), page.to) || posix.basename(page.to)) + (place && '#' + place);
}

/** The colours of the code, each pair of light and dark with a class of its own: no style is written in the pages */
function createPainter() {
	const classes = new Map();
	const classOf = ({ light, dark }) => {
		const key = [light.color, dark.color, light.fontStyle].join(' ');
		if (!classes.has(key))
			classes.set(key, 'k' + classes.size);
		return classes.get(key);
	};
	return {
		async paint(code, language) {
			if (!language)
				return escape(code);
			const lines = await codeToTokensWithThemes(code, { lang: LANGUAGES[language] ?? language, themes: { light: 'github-light', dark: 'github-dark' } });
			return lines.map(line => line.map(token => `<span class="${classOf(token.variants)}">${escape(token.content)}</span>`).join('')).join('\n');
		},
		// A font style is a set of bits: 1 is italic and 2 is bold
		css: () => [...classes].map(([key, name]) => {
			const [light, dark, style] = key.split(' ');
			return `.${name}{color:light-dark(${light},${dark})${style & 1 ? ';font-style:italic' : ''}${style & 2 ? ';font-weight:650' : ''}}`;
		}).join('\n'),
	};
}

/** A Markdown file as the HTML of its text, with the headings it has */
async function render(page, painter) {
	const headings = [];
	const images = new Set();
	const taken = new Map();
	const marked = new Marked({
		async: true,
		gfm: true,
		async walkTokens(token) {
			if (token.type === 'code')
				token.painted = await painter.paint(token.text, token.lang);
		},
		renderer: {
			heading({ tokens, depth, text }) {
				// As on GitHub, a second heading of the same words gets a number
				const plain = idOf(text.replace(/[`*_]|\[([^\]]*)\]\([^)]*\)/g, '$1'));
				const count = taken.get(plain) ?? 0;
				taken.set(plain, count + 1);
				const id = count ? `${plain}-${count}` : plain;
				const inside = this.parser.parseInline(tokens);
				headings.push({ id, depth, title: inside.replace(/<[^>]+>/g, '') });
				if (depth === 1)
					return `<h1>${inside}</h1>\n`;
				// A heading that begins with the number of a step shows it as one
				const step = /^(\d+)\. (.*)$/s.exec(inside);
				const shown = step ? `<span class="step">${step[1]}</span><span>${step[2]}</span>` : inside;
				return `<h${depth} id="${id}"${step ? ' class="is-step"' : ''}><a class="anchor" href="#${id}">${shown}</a></h${depth}>\n`;
			},
			image({ href, text }) {
				// A picture of the repository goes with the pages, in one folder for them all
				const file = fileOf(href, page.source);
				images.add(file);
				const size = /<svg[^>]* width="(\d+)" height="(\d+)"/.exec(readFileSync(new URL(file, ROOT), 'utf8'));
				const to = posix.relative(posix.dirname(page.to), 'images/' + posix.basename(file));
				return `<img src="${escape(to)}" alt="${escape(text)}"${size ? ` width="${size[1]}" height="${size[2]}"` : ''}>`;
			},
			link({ href, tokens }) {
				return `<a href="${escape(linkOf(href, page.source, page.to))}">${this.parser.parseInline(tokens)}</a>`;
			},
			code(token) {
				return `<pre${token.lang ? ` data-language="${escape(token.lang)}"` : ''}><code>${token.painted}</code></pre>\n`;
			},
			table(token) {
				const cell = (name, each) => `<${name}${each.align ? ` class="is-${each.align}"` : ''}>${this.parser.parseInline(each.tokens)}</${name}>`;
				const head = token.header.some(each => each.text.trim()) ? `<thead><tr>${token.header.map(each => cell('th', each)).join('')}</tr></thead>` : '';
				return `<div class="table"><table>${head}<tbody>${token.rows.map(row => `<tr>${row.map(each => cell('td', each)).join('')}</tr>`).join('')}</tbody></table></div>\n`;
			},
		},
	});
	const html = await marked.parse(readFileSync(new URL(page.source, ROOT), 'utf8'));
	return { html, headings, images };
}

/** What is between `{{` and `}}` in a file of site/, replaced by its value. A name with no value stops the build */
function fill(template, values) {
	return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
		if (!(name in values))
			throw new Error('Nothing to put in {{' + name + '}}');
		return values[name];
	});
}

const read = path => readFileSync(new URL(path, ROOT), 'utf8');
function write(path, content) {
	const file = new URL(path, OUT);
	mkdirSync(dirname(file.pathname), { recursive: true });
	writeFileSync(file, content);
}
const copy = (from, to) => cpSync(new URL(from, ROOT), new URL(to, OUT), { recursive: true });

export async function buildSite({ siteUrl = process.env.SITE_URL ?? 'https://tabbydock.tin.cat/' } = {}) {
	const site = new URL(siteUrl);
	if (!site.pathname.endsWith('/'))
		throw new Error('SITE_URL ends with a slash');
	const base = site.pathname;
	const { version } = JSON.parse(read('package.json'));
	rmSync(OUT, { recursive: true, force: true });

	// The library, as built, for the documentation's shell and for the demo
	for (const file of ['tabbydock.js', 'tabbydock.css', 'tabbydock.page.global.js'])
		copy('dist/' + file, 'tabbydock/' + file);
	for (const file of ['logo.svg', 'logo-wordmark.svg', 'logo-wordmark-dark.svg', 'screenshot-light.png', 'screenshot-dark.png'])
		copy('assets/' + file, 'assets/' + file);
	// The film of the home page, made by scripts/site-video.mjs, and the picture each starts with
	for (const file of ['film-light.webm', 'film-dark.webm', 'film-light.jpg', 'film-dark.jpg'])
		copy('site/' + file, 'assets/' + file);

	// The home page
	const painter = createPainter();
	const shared = { base, site: site.href, version, repository: REPOSITORY };
	write('index.html', fill(read('site/home.html'), {
		...shared,
		codeShell: await painter.paint(HOME_CODE.shell, 'html'), codeRule: await painter.paint(HOME_CODE.rule, 'js'),
		frameworks: PAGES.filter(page => page.to.startsWith('frameworks/')).map(page => `<li><a href="docs/#${base}docs/pages/${page.to}">${escape(page.title)}</a></li>`).join('\n\t\t\t'),
	}));
	write('404.html', fill(read('site/404.html'), shared));
	copy('site/home.css', 'home.css');
	copy('site/home.js', 'home.js');
	copy('site/theme.js', 'theme.js');
	copy('assets/logo.svg', 'favicon.svg');
	write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.href}sitemap.xml\n`);
	// The home page is the one that is to be found; the rest is reached from it
	write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.href}</loc></url></urlset>\n`);

	// The documentation: a page for each file, and the shell they are read in
	const template = read('site/docs/page.html');
	const contents = [];
	for (const [index, page] of PAGES.entries()) {
		const { html, headings, images } = await render(page, painter);
		for (const file of images)
			copy(file, 'docs/pages/images/' + posix.basename(file));
		const up = posix.relative(posix.dirname(page.to), '.') || '.';
		const beside = (other, name) => other ? `<a class="${name}" href="${up}/${other.to}"><small>${name === 'next' ? 'Next' : 'Before'}</small>${escape(other.title)}</a>` : '<span></span>';
		write('docs/pages/' + page.to, fill(template, {
			...shared, up, html,
			title: escape(page.title), icon: page.icon, path: page.to,
			source: `${REPOSITORY}/blob/main/${page.source}`,
			before: beside(PAGES[index - 1], 'before'), next: beside(PAGES[index + 1], 'next'),
		}));
		contents.push({ ...page, source: undefined, headings: headings.filter(heading => heading.depth === 2).map(({ id, title }) => ({ id, title })) });
	}
	write('docs/pages/code.css', painter.css() + '\n');
	write('docs/contents.js', '/* Made by scripts/site.mjs: the pages of the documentation and their headings */\nexport default ' + JSON.stringify(contents, null, '\t') + ';\n');
	write('docs/index.html', fill(read('site/docs/shell.html'), shared));
	for (const file of ['shell.js', 'shell.css', 'icons.svg'])
		copy('site/docs/' + file, 'docs/' + file);
	for (const file of ['page.css', 'page.js'])
		copy('site/docs/' + file, 'docs/pages/' + file);

	// The demo: the showcase's files, and its server's part as a service worker
	write('demo/index.html', fill(read('site/demo/start.html'), shared));
	copy('site/demo/start.js', 'demo/start.js');
	for (const [name, from] of Object.entries(DEMO_FILES))
		copy(from, 'demo/' + name);
	await build({ absWorkingDir: ROOT.pathname, entryPoints: ['site/demo/worker.js'], outfile: 'dist-site/demo/worker.js', bundle: true, format: 'iife', minify: true, target: ['chrome123', 'firefox147', 'safari26.2'], loader: { '.html': 'text' } });

	return { pages: PAGES.length };
}

if (import.meta.main) {
	const { pages } = await buildSite();
	console.log(`dist-site/: the home page, ${pages} pages of documentation and the demo`);
}
