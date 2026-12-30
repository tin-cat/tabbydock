/** Builds dist/: the ES module, the file for a page with no build step, the styles and the types. Prints their sizes */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url).pathname;
const { version } = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
rmSync(root + 'dist', { recursive: true, force: true });

const shared = {
	absWorkingDir: root,
	bundle: true,
	target: ['chrome123', 'firefox147', 'safari26.2'],
	banner: { js: `/*! Tabbydock ${version}, MIT licence */`, css: `/*! Tabbydock ${version}, MIT licence */` },
	sourcemap: true,
};
await Promise.all([
	build({ ...shared, entryPoints: { tabbydock: 'src/index.ts', 'tabbydock.page': 'src/page.ts' }, outdir: 'dist', format: 'esm' }),
	build({ ...shared, entryPoints: { 'tabbydock.global': 'src/global.ts' }, outdir: 'dist', format: 'iife', globalName: 'Tabbydock', minify: true }),
	build({ ...shared, entryPoints: { 'tabbydock.page.global': 'src/page.ts' }, outdir: 'dist', format: 'iife', globalName: 'TabbydockPage', minify: true }),
	build({ ...shared, entryPoints: { tabbydock: 'src/tabbydock.css', 'tabbydock.tabler': 'src/tabler.css' }, outdir: 'dist', minify: true }),
]);
execFileSync(root + 'node_modules/.bin/tsc', ['-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });

for (const file of ['tabbydock.global.js', 'tabbydock.page.global.js', 'tabbydock.css', 'tabbydock.tabler.css'])
	console.log(file + ': ' + (gzipSync(readFileSync(root + 'dist/' + file)).length / 1000).toFixed(1) + ' kB compressed');
