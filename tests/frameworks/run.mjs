/**
 * Runs the recipes of docs/frameworks: for each, an application of that framework is made in a temporary folder with
 * the code of its page, started, and asked what check.mjs asks. `node tests/frameworks/run.mjs [name ...]`.
 * It needs Docker, the network, and `npm run build` done. It is slow, and not part of `npm test`.
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, checkInBrowser } from './check.mjs';
import { blocksOf, fill } from './extract.mjs';

const dist = new URL('../../dist/', import.meta.url);
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(new URL('apps/', import.meta.url)).filter(name => name.endsWith('.mjs')).map(name => name.slice(0, -4));

/** Runs a command to its end, its output shown only if it fails */
export function run(command, args, options = {}) {
	return new Promise((resolve, reject) => {
		let output = '';
		const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
		child.stdout.on('data', part => output += part);
		child.stderr.on('data', part => output += part);
		child.on('error', reject).on('close', code => code === 0 ? resolve(output) : reject(new Error(`${command} ${args.join(' ')}\n${output.slice(-3000)}`)));
	});
}

async function untilUp(base, child, log) {
	for (let tries = 0; tries < 600; tries++) {
		if (child.exitCode !== null)
			throw new Error('It stopped:\n' + log().slice(-3000));
		try {
			await fetch(base + '/test/up', { redirect: 'manual' });
			return;
		}
		catch {
			await new Promise(resolve => setTimeout(resolve, 500));
		}
	}
	throw new Error('It never answered:\n' + log().slice(-3000));
}

let failed = 0;
for (const name of names) {
	const app = await import(`./apps/${name}.mjs`);
	const folder = mkdtempSync(join(tmpdir(), 'tabbydock-' + name + '-'));
	const base = 'http://localhost:' + app.port;
	let server = null;
	let log = '';
	try {
		const blocks = blocksOf(name);
		/** Writes a file of the application: a piece of the recipe as it is, or a text with pieces in it */
		const write = (path, text = blocks.get(path)) => {
			if (text === undefined)
				throw new Error('The recipe has no ' + path);
			mkdirSync(join(folder, path, '..'), { recursive: true });
			writeFileSync(join(folder, path), fill(text, blocks));
		};
		/** The built library and the one rule the shell's page needs, where the recipe's page looks for them */
		const assets = path => {
			mkdirSync(join(folder, path), { recursive: true });
			for (const file of ['tabbydock.global.js', 'tabbydock.page.global.js', 'tabbydock.css'])
				cpSync(new URL(file, dist), join(folder, path, file));
			writeFileSync(join(folder, path, 'shell.css'), 'body { margin: 0 }\n');
		};
		const { command, args, options } = await app.start({ folder, write, assets, run, blocks, port: app.port });
		server = spawn(command, args, { cwd: folder, ...options, stdio: ['ignore', 'pipe', 'pipe'] });
		server.stdout.on('data', part => log += part);
		server.stderr.on('data', part => log += part);
		await untilUp(base, server, () => log);
		await check(base, app.expects);
		await checkInBrowser(base, app.expects?.orders);
		await app.also?.(base);
		console.log('ok    ' + name);
	}
	catch (error) {
		failed++;
		console.log('FAIL  ' + name + '\n' + (error.stack ?? error) + '\nWhat it said:\n' + log.slice(-3000));
	}
	finally {
		server?.kill();
		await app.stop?.({ run });
		rmSync(folder, { recursive: true, force: true });
	}
}
process.exit(failed ? 1 : 0);
