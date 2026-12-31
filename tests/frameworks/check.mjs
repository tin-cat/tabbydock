/**
 * What a recipe has to do, asked of an application made with it. The application has an office under /office with
 * the pages /office/orders (whoever is signed in) and /office/payroll (nobody), and GET /test/sign-in signs in.
 */
import assert from 'node:assert/strict';
import { request } from 'node:http';

/** The person who signs in: a name that would break the element the options are written in, if it were written as it is */
export const PERSON = 'x</script><!--<script>';

export async function check(base, { orders = '/office/orders', payroll = '/office/payroll', missing = '/office/nothing', missingIsShell = false, forbiddenIsShell = false, hasName = true } = {}) {
	let cookies = '';
	const ask = (path, dest, method = 'GET') => new Promise((resolve, reject) => {
		const headers = { ...(dest ? { 'Sec-Fetch-Dest': dest } : {}), ...(cookies ? { Cookie: cookies } : {}), Accept: 'text/html' };
		request(base + path, { method, headers }, response => {
			let body = '';
			response.setEncoding('utf8').on('data', part => body += part).on('end', () => {
				const set = response.headers['set-cookie'] ?? [];
				if (set.length) {
					const jar = new Map(cookies.split('; ').filter(Boolean).map(each => each.split(/=(.*)/s).slice(0, 2)));
					set.forEach(each => jar.set(...each.split(';')[0].split(/=(.*)/s).slice(0, 2)));
					cookies = [...jar].map(([name, value]) => name + '=' + value).join('; ');
				}
				resolve({ status: response.statusCode, headers: response.headers, body });
			});
		}).on('error', reject).end();
	});
	const isShell = ({ body }) => body.includes('data-tabbydock');

	// Nobody signed in: the way to the sign-in page, never an empty shell
	const stranger = await ask(orders, 'document');
	assert.ok(!isShell(stranger) && stranger.status !== 200, 'a stranger is given the shell, or the page');

	const signed = await ask('/test/sign-in', 'document');
	assert.ok(signed.status < 400, 'signing in: ' + signed.status + ' ' + signed.body.slice(0, 300));

	const shell = await ask(orders, 'document');
	assert.equal(shell.status, 200);
	assert.ok(isShell(shell), 'a document is not answered with the shell');
	// In an element of their own, or as the value of the attribute
	const inElement = /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/.exec(shell.body)?.[1];
	const inAttribute = /data-tabbydock="([^"]+)"/.exec(shell.body)?.[1];
	const written = inElement ?? inAttribute;
	assert.ok(written, 'the options are not written');
	// No "<" at all: one could end the element, or with "<!--<script" keep it from ending where it should
	assert.ok(!written.includes('<'), 'the options are written with a "<" in them');
	// An attribute is read as the browser reads it: what the template escaped is what was written
	const ESCAPED = { quot: '"', amp: '&', lt: '<', gt: '>', '#039': "'", '#39': "'", '#34': '"' };
	const options = JSON.parse(inElement ?? inAttribute.replace(/&(quot|amp|lt|gt|#0?39|#34);/g, (_, name) => ESCAPED[name]));
	assert.ok(options.home && options.name && options.menu[0].items.length, 'the options are not whole');
	if (hasName)
		assert.equal(options.storage, PERSON, 'the name of the person is not written safely');
	else
		assert.ok(options.storage);

	for (const dest of ['iframe', 'empty', null]) {
		const page = await ask(orders, dest);
		assert.equal(page.status, 200);
		assert.ok(!isShell(page) && page.body.includes('Orders'), `asked as ${dest}, the page is not given`);
	}
	for (const answer of [shell, await ask(orders, 'iframe')]) {
		assert.match(String(answer.headers.vary), /sec-fetch-dest/i);
		const policy = String(answer.headers['content-security-policy']);
		assert.ok(/frame-src 'self'/.test(policy) && /frame-ancestors 'self'/.test(policy), 'the policy: ' + policy);
		assert.match(answer.headers['x-frame-options'] ?? 'SAMEORIGIN', /^sameorigin$/i);
	}

	// What the person may not see says so by itself
	// Where the recipe says the shell comes before a check, the tab is the one refused
	const forbidden = await ask(payroll, forbiddenIsShell ? 'iframe' : 'document');
	assert.ok(forbidden.status === 403 && !isShell(forbidden), 'a forbidden page: ' + forbidden.status);
	const nothing = await ask(missing, 'document');
	if (missingIsShell)
		assert.equal((await ask(missing, 'iframe')).status, 404);
	else
		assert.ok(nothing.status === 404 && !isShell(nothing), 'a page that is not there: ' + nothing.status);
	// Only a GET is a page to show
	assert.ok(!isShell(await ask(orders, 'document', 'POST')), 'a POST is answered with the shell');
}

/** In a browser: the shell is there, and the page is in a tab of it */
export async function checkInBrowser(base, orders = '/office/orders') {
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage();
		const errors = [];
		page.on('console', message => message.type() === 'error' && errors.push(message.text()));
		await page.goto(base + '/test/sign-in');
		await page.goto(base + orders);
		await page.getByRole('tab', { name: 'Orders' }).waitFor({ timeout: 10_000 });
		await page.frameLocator('iframe').first().getByRole('heading', { name: 'Orders' }).waitFor({ timeout: 10_000 });
		assert.deepEqual(errors, []);
	}
	finally {
		await browser.close();
	}
}
