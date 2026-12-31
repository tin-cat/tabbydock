/** Runs every example at once, and says where each one is. They stop together, with Ctrl+C */
import { spawn } from 'node:child_process';

const root = new URL('../', import.meta.url);
const EXAMPLES = { showcase: 4300, smallest: 4310, layouts: 4311, palette: 4312, page: 4313, server: 4314, tabler: 4315, changed: 4316 };

for (const [name, port] of Object.entries(EXAMPLES)) {
	const example = spawn(process.execPath, [`examples/${name}/server.mjs`], { cwd: root, stdio: 'inherit', env: { ...process.env, PORT: String(port) } });
	example.on('exit', code => {
		// One that cannot start, its address taken, is worth stopping for
		if (code)
			process.exit(code);
	});
	process.on('exit', () => example.kill());
}
for (const signal of ['SIGINT', 'SIGTERM'])
	process.on(signal, () => process.exit());
