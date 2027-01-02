/**
 * Builds the project's website in dist-site/, from files alone, for a host with no server of its own:
 *
 * - `/`: the home page, an ordinary page. From `site/home.html`.
 * - `/docs/`: the documentation in a Tabbydock shell, and `/docs/pages/`, its pages, made from the Markdown files
 *   of the repository.
 * - `/demo/`: the showcase of `examples/showcase`, whose server's part is done by a service worker.
 * - `/robots.txt` and `/sitemap.xml`, which tell a search engine of the home page and of each page of the
 *   documentation, and `/llms.txt` and `/llms-full.txt`, for an AI assistant: the repository's `llms.txt` with links
 *   that lead somewhere from a website, and the whole documentation in one file.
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
/** Where a file of the repository is read as it is written */
const RAW = 'https://raw.githubusercontent.com/tin-cat/tabbydock/main/';
/** Names shiki has another name for */
const LANGUAGES = { django: 'jinja' };

/**
 * The pages of the documentation, in the order of the menu. `source` is a file of the repository; `to` is where it goes
 * under /docs/pages/; `title` is how the menu calls it; `description` is what a search engine shows under its name.
 */
export const PAGES = [
	{ section: 'Start', title: 'Overview', icon: 'compass', source: 'docs/README.md', to: 'index.html', description: 'What Tabbydock is, what an application has to bring to use it, its size, the browsers it runs in and its limits.' },
	{ section: 'Start', title: 'Getting started', icon: 'flag', source: 'docs/getting-started.md', to: 'getting-started.html', description: 'Add Tabbydock to a server-rendered web application step by step: install it, write the shell page, answer the shell or the page, and adapt your menu.' },
	{ section: 'Start', title: 'Examples', icon: 'shapes', source: 'examples/README.md', to: 'examples.html', description: "Runnable examples of Tabbydock: the smallest shell, areas and saved layouts, the command palette, page marks, the server's part, Tabler and a full showcase." },
	{ section: 'Start', title: 'With an AI assistant', icon: 'spark', source: 'docs/ai.md', to: 'ai.html', description: "How to add Tabbydock to an application with Claude Code, Cursor, Copilot or another AI assistant, using the project's llms.txt." },
	{ section: 'Your server', title: 'The server\'s part', icon: 'server', source: 'docs/server.md', to: 'server.html', description: 'What your server does for Tabbydock: answer the shell or the page by the Sec-Fetch-Dest header, set the security headers, and handle signing in.' },
	{ section: 'Your server', title: 'Symfony', icon: 'recipe', source: 'docs/frameworks/symfony.md', to: 'frameworks/symfony.html', description: 'Tabbydock in a Symfony application with Twig: the listener that answers the shell or the page, the headers, the menu, and the files to copy.' },
	{ section: 'Your server', title: 'Laravel', icon: 'recipe', source: 'docs/frameworks/laravel.md', to: 'frameworks/laravel.html', description: 'Tabbydock in a Laravel application with Blade: the middleware that answers the shell or the page, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'Plain PHP', icon: 'recipe', source: 'docs/frameworks/php.md', to: 'frameworks/php.html', description: 'Tabbydock in a plain PHP application, with no framework: answering the shell or the page, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'Django', icon: 'recipe', source: 'docs/frameworks/django.md', to: 'frameworks/django.html', description: 'Tabbydock in a Django application: the middleware that answers the shell or the page, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'Rails', icon: 'recipe', source: 'docs/frameworks/rails.md', to: 'frameworks/rails.html', description: 'Tabbydock in a Ruby on Rails application: the controller code that answers the shell or the page, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'Express', icon: 'recipe', source: 'docs/frameworks/express.md', to: 'frameworks/express.html', description: 'Tabbydock in a Node application with Express: the middleware that answers the shell or the page, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'ASP.NET Core', icon: 'recipe', source: 'docs/frameworks/aspnet-core.md', to: 'frameworks/aspnet-core.html', description: 'Tabbydock in an ASP.NET Core application with MVC, Razor Pages or minimal APIs: the middleware, the headers, and the files to copy.' },
	{ section: 'Your server', title: 'Spring Boot', icon: 'recipe', source: 'docs/frameworks/spring-boot.md', to: 'frameworks/spring-boot.html', description: 'Tabbydock in a Spring Boot application with Spring Security and Thymeleaf: answering the shell or the page, the headers, and the files to copy.' },
	{ section: 'The shell', title: 'Options and functions', icon: 'sliders', source: 'docs/options.md', to: 'options.html', description: 'Every option and function of Tabbydock: createTabbydock, the menu, commands, search, icons, texts, desktops, areas, and options that change while it is open.' },
	{ section: 'The shell', title: 'What a page can say', icon: 'page', source: 'docs/pages.md', to: 'pages.html', description: 'What a page in a Tabbydock tab can tell the shell: its icon, unsaved work, attention badges, commands, opening tabs, and what data it shows or changed.' },
	{ section: 'The shell', title: 'Layouts', icon: 'layout', source: 'docs/layouts.md', to: 'layouts.html', description: 'How Tabbydock remembers tabs, areas and sizes: keeping layouts in the browser or on your server, a first layout, named layouts, and their shape.' },
	{ section: 'The shell', title: 'Shortcuts', icon: 'keys', source: 'docs/shortcuts.md', to: 'shortcuts.html', description: 'The keyboard shortcuts of a Tabbydock shell: every action with its name and keys, and how an application changes or removes them.' },
	{ section: 'The shell', title: 'Theming', icon: 'palette', source: 'docs/theming.md', to: 'theming.html', description: 'Styling a Tabbydock shell: every CSS variable, light and dark, and the ready-made skin for Tabler.' },
	{ section: 'The shell', title: 'Security', icon: 'shield', source: 'docs/security.md', to: 'security.html', description: 'Security of an application in a Tabbydock shell: who may see a page, framing limited to your own site, the content security policy, and a list to check.' },
	{ section: 'The project', title: 'Changelog', icon: 'clock', source: 'CHANGELOG.md', to: 'changelog.html', description: 'What changed in each version of Tabbydock, with the changes to functions and options that an application must follow.' },
];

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

/** The sentence of the repository's llms.txt that is true of the package and not of a website, and what is said here */
const IN_PACKAGE = 'Every link of this file leads to a file of the installed package, unless it is a full address.';
const ON_SITE = 'Every link of this file leads to a file of the repository, as it is now. Once the package is installed, read the same files under `node_modules/tabbydock/`: they match the version in use.';

/** The repository's llms.txt for the website: its links, written from the repository, lead to the files themselves */
export function llmsOf(text, exists = path => existsSync(new URL(path, ROOT))) {
	if (!text.includes(IN_PACKAGE))
		throw new Error('llms.txt no longer says where its links lead, in the words the website replaces');
	return text.replace(IN_PACKAGE, ON_SITE).replace(/\]\(([^)\s]+)\)/g, (whole, href) => {
		if (/^[a-z][a-z0-9+.-]*:/i.test(href))
			return whole;
		const [path, place = ''] = href.split('#');
		return `](${RAW}${fileOf(path, 'llms.txt', exists)}${place && '#' + place})`;
	});
}

/** The colours of the code, each with a class of its own: no style is written in the pages */
function createPainter() {
	const classes = new Map();
	const classOf = ({ light }) => {
		const key = [light.color, light.fontStyle].join(' ');
		if (!classes.has(key))
			classes.set(key, 'k' + classes.size);
		return classes.get(key);
	};
	return {
		async paint(code, language) {
			if (!language)
				return escape(code);
			const lines = await codeToTokensWithThemes(code, { lang: LANGUAGES[language] ?? language, themes: { light: 'github-light' } });
			return lines.map(line => line.map(token => `<span class="${classOf(token.variants)}">${escape(token.content)}</span>`).join('')).join('\n');
		},
		// A font style is a set of bits: 1 is italic and 2 is bold
		css: () => [...classes].map(([key, name]) => {
			const [colour, style] = key.split(' ');
			return `.${name}{color:${colour}${style & 1 ? ';font-style:italic' : ''}${style & 2 ? ';font-weight:650' : ''}}`;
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
	for (const file of ['logo.svg', 'logo-wordmark.svg', 'logo-wordmark-dark.svg', 'screenshot.png'])
		copy('assets/' + file, 'assets/' + file);
	// The film of the home page, made by scripts/site-video.mjs, and the picture it starts with
	for (const file of ['film.webm', 'film.jpg'])
		copy('site/' + file, 'assets/' + file);

	// The home page
	const painter = createPainter();
	const shared = { base, site: site.href, version, repository: REPOSITORY };
	const recipes = PAGES.filter(page => page.to.startsWith('frameworks/'));
	write('index.html', fill(read('site/home.html'), {
		...shared,
		frameworks: escape(new Intl.ListFormat('en').format(recipes.map(page => page.title))),
		recipes: recipes.map(page => `\t\t\t<a href="docs/pages/${page.to}" data-shell="docs/#${base}docs/pages/${page.to}">${escape(page.title)}</a>`).join('\n'),
		// "<" as JSON may write it too, so that nothing in it ends the element it is in
		about: JSON.stringify({
			'@context': 'https://schema.org',
			'@graph': [
				{ '@type': 'WebSite', name: 'Tabbydock', url: site.href },
				{
					'@type': 'SoftwareSourceCode', name: 'Tabbydock', version, url: site.href, codeRepository: REPOSITORY,
					description: 'A desktop-like shell for web applications: areas, columns and tabs that dock, each tab an ordinary server-rendered page of the application in a frame of its own.',
					programmingLanguage: ['TypeScript', 'CSS'], runtimePlatform: 'Web browser', license: 'https://opensource.org/licenses/MIT',
					author: { '@type': 'Organization', name: 'tin.cat', url: 'https://tin.cat' },
				},
			],
		}).replaceAll('<', '\\u003c'),
	}));
	write('404.html', fill(read('site/404.html'), shared));
	copy('site/home.css', 'home.css');
	copy('site/home.js', 'home.js');
	// The two faces of the headings, the menu and the buttons, each with its licence beside it
	for (const file of ['ibm-plex-sans.woff2', 'ibm-plex-sans-LICENSE.txt', 'onest.woff2', 'onest-LICENSE.txt'])
		copy('site/fonts/' + file, 'fonts/' + file);
	copy('assets/logo.svg', 'favicon.svg');
	// Visits are counted on the published address only, which the script is told here
	write('analytics.js', fill(read('site/analytics.js'), { host: site.hostname }));
	write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.href}sitemap.xml\n`);
	// What is to be found: the home page, and each page of the documentation, which reads well by itself
	const found = [site.href, ...PAGES.map(page => site.href + 'docs/pages/' + page.to)];
	write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${found.map(address => `<url><loc>${escape(address)}</loc></url>`).join('\n')}\n</urlset>\n`);
	// For an AI assistant: where each thing is, and the whole documentation in one file
	write('llms.txt', llmsOf(read('llms.txt')));
	write('llms-full.txt', [
		`# Tabbydock: the whole documentation\n\n> Every page of Tabbydock's documentation in one file, each under the address of the file it is. What to read first, and the rules for an assistant, are in ${site.href}llms.txt\n`,
		...PAGES.map(page => `---\n\nFile: ${RAW}${page.source}\n\n${read(page.source).trim()}\n`),
	].join('\n'));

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
			...shared, up, html, description: escape(page.description),
			title: escape(page.title), icon: page.icon, path: page.to,
			source: `${REPOSITORY}/blob/main/${page.source}`,
			before: beside(PAGES[index - 1], 'before'), next: beside(PAGES[index + 1], 'next'),
		}));
		contents.push({ ...page, source: undefined, description: undefined, headings: headings.filter(heading => heading.depth === 2).map(({ id, title }) => ({ id, title })) });
	}
	write('docs/pages/code.css', painter.css() + '\n');
	write('docs/contents.js', '/* Made by scripts/site.mjs: the pages of the documentation and their headings */\nexport default ' + JSON.stringify(contents, null, '\t') + ';\n');
	write('docs/index.html', fill(read('site/docs/shell.html'), shared));
	for (const file of ['shell.js', 'shell.css', 'icons.svg'])
		copy('site/docs/' + file, 'docs/' + file);
	for (const file of ['page.css', 'page.js', 'framed.js'])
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
