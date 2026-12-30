/** Express */
export const port = 4402;
export const expects = { missingIsShell: true, forbiddenIsShell: true };

const server = `import express from 'express';
import { answerWithShell } from './tabbydock.js';

const app = express();
app.use('/assets', express.static('assets'));
app.get('/test/sign-in', (request, response) => response.cookie('person', 'yes', { httpOnly: true }).send('Signed in'));
app.get('/test/up', (request, response) => response.send('up'));
app.get('/login', (request, response) => response.send('Sign in'));

function signedIn(request, response, next) {
	if (!/(^|; )person=yes/.test(request.get('Cookie') ?? ''))
		return response.redirect('/login');
	request.person = { id: 'x</script><!--<script>' };
	next();
}

@@server.js@@

app.get('/office/orders', (request, response) => response.send('<!doctype html><title>Orders</title><script src="/assets/tabbydock.page.global.js"></script><h1>Orders</h1>'));
app.all('/office/payroll', (request, response) => response.status(403).send('Not for you'));
app.listen(Number(process.env.PORT));
`;

export async function start({ folder, write, assets, run, port }) {
	write('package.json', '{ "type": "module", "dependencies": { "express": "5.3.0" } }\n');
	write('tabbydock.js');
	write('server.js', server);
	assets('assets');
	await run('npm', ['install', '--no-audit', '--no-fund', '--silent'], { cwd: folder });
	return { command: 'node', args: ['server.js'], options: { env: { ...process.env, PORT: String(port) } } };
}
