/**
 * Records the film of the home page: the showcase used by a hand, in light and in dark. Run it with
 * `npm run site:video` after a change to how the window looks; it writes site/film-light.webm and
 * site/film-dark.webm, and the picture each starts with.
 *
 * The showcase is real and so is what happens in it: a browser is driven with a mouse, and what it draws is kept,
 * frame by frame. The arrow is an element put over the page, since a browser does not draw its own in a picture.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const ROOT = new URL('../', import.meta.url);
const PORT = 4391;
const HOME = `http://localhost:${PORT}`;
const [WIDTH, HEIGHT, SCALE] = [1280, 800, 1.5];
const RATE = 30;
const wait = time => new Promise(resolve => setTimeout(resolve, time));

/** The showcase, started for the film and stopped after it */
async function withShowcase(run) {
	const server = spawn(process.execPath, ['examples/showcase/server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
	try {
		await once(server.stdout, 'data');
		await run();
	}
	finally {
		server.kill();
	}
}

/** The hand: an arrow over the page that goes where the mouse goes, at the pace of a person */
async function createHand(page) {
	await page.evaluate(() => {
		const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		arrow.setAttribute('viewBox', '0 0 24 24');
		arrow.id = 'film-hand';
		const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		shape.setAttribute('d', 'M5 2.5v17.2l4.6-4.3 3 6.6 2.9-1.3-3-6.5 6.3-.4Z');
		shape.setAttribute('fill', '#111');
		shape.setAttribute('stroke', '#fff');
		shape.setAttribute('stroke-width', '1.6');
		shape.setAttribute('stroke-linejoin', 'round');
		arrow.append(shape);
		Object.assign(arrow.style, { position: 'fixed', left: '0', top: '0', width: '26px', height: '26px', zIndex: '2147483647', pointerEvents: 'none', translate: '640px 420px', filter: 'drop-shadow(0 1px 2px #0006)', transformOrigin: '5px 3px' });
		document.body.append(arrow);
	});
	let at = { x: 640, y: 420 };
	const hand = {
		/** To a point, slowing as it arrives */
		async to(x, y, time = 650) {
			await page.evaluate(([left, top, ms]) => {
				const arrow = document.getElementById('film-hand');
				arrow.style.transition = `translate ${ms}ms cubic-bezier(0.3, 0, 0.2, 1), scale 120ms`;
				arrow.style.translate = `${left - 5}px ${top - 3}px`;
			}, [x, y, time]);
			const steps = Math.max(2, Math.round(time / 16));
			for (let step = 1; step <= steps; step++) {
				// The same curve as the arrow's, near enough: what is under the mouse lights up as the arrow passes
				const part = step / steps;
				const eased = part * part * (3 - 2 * part);
				await page.mouse.move(at.x + (x - at.x) * eased, at.y + (y - at.y) * eased);
				await wait(time / steps);
			}
			at = { x, y };
		},
		async over(target, time) {
			const box = await target.boundingBox();
			await hand.to(box.x + box.width / 2, box.y + box.height / 2, time);
		},
		async press(isDown) {
			await page.evaluate(down => document.getElementById('film-hand').style.scale = down ? '0.82' : '1', isDown);
			await (isDown ? page.mouse.down() : page.mouse.up());
		},
		async click(target, time) {
			await hand.over(target, time);
			await wait(180);
			await hand.press(true);
			await wait(90);
			await hand.press(false);
		},
		/** Takes what is under it to a point, through another on the way if given */
		async drag(target, x, y, time = 900) {
			await hand.over(target);
			await wait(200);
			await hand.press(true);
			await wait(150);
			await hand.to(x, y, time);
			await wait(650);
			await hand.press(false);
		},
	};
	return hand;
}

const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const desktop = (page, place) => page.getByRole('navigation', { name: 'Desktops' }).locator('.tabbydock-desktop').nth(place - 1);
const settled = page => page.waitForFunction(() => document.querySelector('[role=tab]') && !document.querySelector('.is-loading'));
const boxOf = async (page, selector) => page.locator(selector).first().boundingBox();

/** The window as the film finds it: three desktops, each with its colour and its pages */
async function prepare(browser, scheme) {
	const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, colorScheme: scheme });
	const page = await context.newPage();
	await page.goto(HOME);
	await settled(page);
	await page.evaluate(mode => window.GardenLook.write({ mode }), scheme);
	const color = async (place, name) => {
		await desktop(page, place).click({ button: 'right' });
		await page.getByRole('menuitem', { name: 'Colour of this desktop' }).click();
		await page.getByRole('menuitemradio', { name }).click();
	};
	const rename = async (place, name) => {
		await desktop(page, place).click({ button: 'right' });
		await page.getByRole('menuitem', { name: 'Rename this desktop' }).click();
		await page.getByRole('dialog').getByRole('textbox').fill(name);
		await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click();
	};
	/** A new desktop starts with the first page, which these two do without */
	const closeFirst = async () => {
		await page.getByRole('tab', { name: /^Today \(/ }).focus();
		await page.keyboard.press('Delete');
		await settled(page);
	};
	/** What the tour's buttons ask of the window */
	const ask = what => page.evaluate(asked => new BroadcastChannel('garden').postMessage({ do: asked }), what);

	// The second desktop: two plants side by side
	await page.getByRole('button', { name: 'New desktop', exact: true }).click();
	await settled(page);
	await ask('compare');
	await withTabs(page, 3);
	await closeFirst();
	await rename(2, 'Succulents');
	await color(2, 'Fuchsia');
	// The third: the map
	await page.getByRole('button', { name: 'New desktop', exact: true }).click();
	await settled(page);
	await page.getByRole('link', { name: 'Map', exact: true }).click();
	await withTabs(page, 2);
	await closeFirst();
	await rename(3, 'Grounds');
	await color(3, 'Clover');
	await rename(1, 'Morning round');
	await desktop(page, 1).click();
	await page.keyboard.press('Escape');
	await settled(page);
	await wait(500);
	const kept = await context.storageState();
	await context.close();
	return kept;
}

/** Waits until the window has that many tabs */
const withTabs = (page, count) => page.waitForFunction(wanted => document.querySelectorAll('[role=tab]').length >= wanted && !document.querySelector('.is-loading'), count);

/** What the hand does, from the first frame to the last */
async function act(page, hand) {
	await wait(900);
	// A screen from the menu
	await hand.click(page.getByRole('link', { name: 'Map', exact: true }), 800);
	await settled(page);
	await wait(700);

	// Its tab is taken to the right half of the page: a column of its own
	const main = await boxOf(page, '.tabbydock-area--main');
	await hand.drag(tab(page, 'Map'), main.x + main.width * 0.86, main.y + main.height * 0.55, 1000);
	await wait(800);

	// The line between the two columns
	const line = page.getByRole('separator', { name: 'Width of the columns' }).first();
	const lineBox = await line.boundingBox();
	await hand.to(lineBox.x + lineBox.width / 2, lineBox.y + lineBox.height * 0.6, 600);
	await wait(150);
	await hand.press(true);
	await hand.to(lineBox.x - 70, lineBox.y + lineBox.height * 0.6, 800);
	await wait(250);
	await hand.press(false);
	await wait(500);

	// A tab goes to the area at the right, beside the one there
	const round = await tab(page, "Today's round").boundingBox();
	await hand.drag(tab(page, 'Tour'), round.x + round.width + 40, round.y + round.height / 2, 1000);
	await wait(700);

	// The palette finds a plant
	await page.keyboard.press('Control+k');
	await wait(500);
	await page.keyboard.type('lotus', { delay: 110 });
	await wait(700);
	await page.keyboard.press('Enter');
	await settled(page);
	await wait(1100);

	// The other desktops, each as it was left
	await hand.click(desktop(page, 2), 900);
	await wait(1700);
	await hand.click(desktop(page, 3), 500);
	await wait(1700);
	await hand.click(desktop(page, 1), 500);
	await wait(1400);
}

/** Films [act] in a window prepared as [kept], and gives the frames with the moment of each */
async function film(browser, scheme, kept) {
	const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: SCALE, colorScheme: scheme, storageState: kept });
	const page = await context.newPage();
	await page.goto(HOME);
	await settled(page);
	const hand = await createHand(page);
	await wait(600);

	const frames = [];
	const session = await context.newCDPSession(page);
	session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
		frames.push({ time: metadata.timestamp, data: Buffer.from(data, 'base64') });
		void session.send('Page.screencastFrameAck', { sessionId });
	});
	await session.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
	await act(page, hand);
	await session.send('Page.stopScreencast');
	await context.close();
	return frames;
}

/** The frames as a film of a steady pace: a browser draws only when something changes */
async function write(frames, name) {
	const ffmpeg = spawn(chromium.executablePath().replace(/chromium[^/]*-\d+\/.*/, '') + 'ffmpeg-1013/ffmpeg-linux', [
		'-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', 'pipe:0',
		'-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-row-mt', '1', '-pix_fmt', 'yuv420p', '-an', new URL(`site/${name}.webm`, ROOT).pathname,
	], { stdio: ['pipe', 'inherit', 'inherit'] });
	const [first, last] = [frames[0].time, frames.at(-1).time];
	let shown = 0;
	for (let time = first; time <= last; time += 1 / RATE) {
		while (shown + 1 < frames.length && frames[shown + 1].time <= time)
			shown++;
		if (!ffmpeg.stdin.write(frames[shown].data))
			await once(ffmpeg.stdin, 'drain');
	}
	ffmpeg.stdin.end();
	await once(ffmpeg, 'exit');
	writeFileSync(new URL(`site/${name}.jpg`, ROOT), frames[0].data);
	return ((last - first)).toFixed(1);
}

await withShowcase(async () => {
	const browser = await chromium.launch();
	for (const scheme of process.argv.slice(2).length ? process.argv.slice(2) : ['light', 'dark']) {
		const frames = await film(browser, scheme, await prepare(browser, scheme));
		console.log(`film-${scheme}: ${await write(frames, 'film-' + scheme)} seconds, ${frames.length} frames drawn`);
	}
	await browser.close();
});
