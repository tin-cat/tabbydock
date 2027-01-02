/** How the website is made from the Markdown files: where their links lead, and the ids of their headings */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { idOf, linkOf, llmsOf } from '../../scripts/site.mjs';

const PAGES = [
	{ source: 'docs/README.md', to: 'index.html' },
	{ source: 'docs/server.md', to: 'server.html' },
	{ source: 'docs/frameworks/rails.md', to: 'frameworks/rails.html' },
	{ source: 'CHANGELOG.md', to: 'changelog.html' },
];
const FILES = new Set([...PAGES.map(page => page.source), 'examples/server/server.mjs']);
const link = (href: string, source: string, from: string): string => linkOf(href, source, from, PAGES, (path: string) => FILES.has(path));

it('a link to another file of the documentation leads to its page, from where the page is', () => {
	assert.equal(link('server.md#2-the-headers', 'docs/README.md', 'index.html'), 'server.html#2-the-headers');
	assert.equal(link('frameworks/rails.md', 'docs/server.md', 'server.html'), 'frameworks/rails.html');
	assert.equal(link('../server.md', 'docs/frameworks/rails.md', 'frameworks/rails.html'), '../server.html');
	assert.equal(link('../CHANGELOG.md', 'docs/README.md', 'index.html'), 'changelog.html');
	assert.equal(link('README.md', 'docs/README.md', 'index.html'), 'index.html');
});

it('a link to a file that is no page leads to the repository', () => {
	assert.equal(link('../../examples/server/server.mjs', 'docs/frameworks/rails.md', 'frameworks/rails.html'), 'https://github.com/tin-cat/tabbydock/blob/main/examples/server/server.mjs');
});

it('a link to another site, or to a place in the same page, is left as it is', () => {
	assert.equal(link('https://tabler.io', 'docs/README.md', 'index.html'), 'https://tabler.io');
	assert.equal(link('#texts', 'docs/README.md', 'index.html'), '#texts');
});

it('a link to nothing, or out of the repository, stops the build', () => {
	assert.throws(() => link('nothing.md', 'docs/README.md', 'index.html'), /not there/);
	assert.throws(() => link('../../elsewhere.md', 'docs/README.md', 'index.html'), /not there/);
});

it('a heading has the id it has on GitHub', () => {
	assert.equal(idOf('2. The headers'), '2-the-headers');
	assert.equal(idOf("The shell's keys"), 'the-shells-keys');
	assert.equal(idOf('With no build step'), 'with-no-build-step');
	assert.equal(idOf('ASP.NET Core'), 'aspnet-core');
});

it('the llms.txt of the website has the links of the repository\'s leading to the files, and says so', () => {
	const RULE = 'Every link of this file leads to a file of the installed package, unless it is a full address.';
	const made = llmsOf(`- ${RULE}\n- [The server](docs/server.md#2-the-headers), [an example](examples/server/server.mjs), [elsewhere](https://tabler.io)`, (path: string) => FILES.has(path));
	assert.ok(!made.includes(RULE));
	assert.ok(made.includes('[The server](https://raw.githubusercontent.com/tin-cat/tabbydock/main/docs/server.md#2-the-headers)'));
	assert.ok(made.includes('[an example](https://raw.githubusercontent.com/tin-cat/tabbydock/main/examples/server/server.mjs)'));
	assert.ok(made.includes('[elsewhere](https://tabler.io)'));
	assert.throws(() => llmsOf(`${RULE} [Gone](docs/gone.md)`, (path: string) => FILES.has(path)), /not there/);
	assert.throws(() => llmsOf('[The server](docs/server.md)', (path: string) => FILES.has(path)), /no longer says/);
});
