/** The documentation says what the code does: its names, its keys and its links */
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { it } from 'node:test';
import { SHORTCUTS } from '../../src/actions.ts';
import { comboKeys, parseCombo } from '../../src/keys.ts';
import { ACTION_NAMES } from '../../src/texts.ts';

const root = resolve(import.meta.dirname, '../..');
const read = (file: string): string => readFileSync(resolve(root, file), 'utf8');

it('every action is in the shortcuts, with its keys', () => {
	const text = read('docs/shortcuts.md');
	for (const name of ACTION_NAMES) {
		assert.ok(text.includes('`' + name + '`'), name);
		const written = SHORTCUTS[name];
		if (written) {
			const row = text.split('\n').find(line => line.startsWith('| `' + name + '`'));
			assert.ok(row?.includes(`\`${written}\` | ${comboKeys(parseCombo(written, false), false).join('+')} | ${comboKeys(parseCombo(written, true), true).join('')} |`), name + ': ' + row);
		}
	}
});

it('every variable of the shell is in the theming, and no other', () => {
	const names = (text: string, pattern: RegExp): string[] => [...new Set([...text.matchAll(pattern)].map(match => match[1]!))].sort();
	const own = read('src/tabbydock.css').split('position: relative;')[0]!;
	assert.deepEqual(names(read('docs/theming.md'), /^\| `(--tabbydock-[\w-]+)`/gm), names(own, /^\t(--tabbydock-[\w-]+):/gm));
});

it('every option and function is in the options', () => {
	const code = read('src/tabbydock.ts');
	const text = read('docs/options.md');
	for (const name of ['ChangeableOptions', 'TabbydockOptions extends ChangeableOptions', 'OpenOptions', 'OpenLayoutOptions', 'TabInfo', 'DesktopInfo', 'ShellInfo', 'Tabbydock']) {
		const body = code.split(`export interface ${name} {`)[1]!.split('\n}')[0]!;
		const members = [...body.matchAll(/^\t(?:readonly )?(\w+)\??[:(]/gm)].map(match => match[1]!);
		assert.ok(members.length, name);
		for (const member of members)
			assert.match(text, new RegExp('[`.]' + member + '\\b'), name + '.' + member);
	}
});

it('what the package carries links to nothing it leaves behind', () => {
	const { files: carried } = JSON.parse(read('package.json')) as { files: string[] };
	// npm adds these whatever the list says
	const isCarried = (path: string): boolean => ['README.md', 'CHANGELOG.md', 'LICENSE.md', 'package.json'].includes(path) || carried.some(each => path === each || path.startsWith(each + '/'));
	for (const file of ['llms.txt', 'CHANGELOG.md', 'examples/README.md', ...globSync('docs/**/*.md', { cwd: root })])
		for (const [, link] of read(file).replace(/```[\s\S]*?```/g, '').matchAll(/\]\((?!https?:)([^)#]+)/g)) {
			const path = resolve(root, dirname(file), link!).slice(root.length + 1);
			assert.ok(isCarried(path), file + ': ' + link);
		}
});

it('every link leads to a file, and to a heading that is there', () => {
	const anchor = (heading: string): string => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
	const files = ['README.md', 'CHANGELOG.md', 'llms.txt', 'examples/README.md', ...globSync('docs/**/*.md', { cwd: root }), 'tests/frameworks/README.md', 'site/README.md', 'SECURITY.md'];
	for (const file of files)
		for (const [, link] of read(file).replace(/```[\s\S]*?```/g, '').matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
			const [path, heading] = link!.split('#');
			const target = path ? resolve(root, dirname(file), path) : resolve(root, file);
			assert.ok(existsSync(target), file + ': ' + link);
			if (heading)
				assert.ok([...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)].some(match => anchor(match[1]!) === heading), file + ': ' + link);
		}
});
