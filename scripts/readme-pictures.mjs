/**
 * Makes the pictures of README.md from the website: the film of the home page as a GIF, since a README shows no video,
 * and one still of each tile's scene. Run it with `npm run readme:pictures` after the film or the tiles change; it
 * writes assets/readme/. It needs `ffmpeg` and `gifsicle` installed.
 */
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = new URL('../', import.meta.url);
const OUT = fileURLToPath(new URL('assets/readme/', ROOT));
const PORT = 4392;
/** The size of every tile's picture, in CSS pixels; they are taken at twice that */
const [WIDTH, HEIGHT] = [340, 220];
/** Each tile as wide and tall as the others, with its scene alone: no words, and no header over it */
const ALIKE = `
	header { display: none !important; }
	.bento { display: flex !important; flex-wrap: wrap; }
	.bento .t { flex: none; width: ${WIDTH}px; height: ${HEIGHT}px; padding-top: 0.6rem; }
	.bento .t > h3, .bento .t > p { display: none; }
	.bento .demo { margin-top: 0; }
`;

function film() {
	const raw = OUT + 'film-raw.gif';
	const filter = 'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle';
	execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', fileURLToPath(new URL('site/film-light.webm', ROOT)), '-vf', filter, raw]);
	execFileSync('gifsicle', ['-O3', '--lossy=30', raw, '-o', OUT + 'film.gif']);
	execFileSync('rm', [raw]);
}

/** The stills are those the home page shows to whoever asked for less motion: the moment each scene explains itself */
async function tiles() {
	const server = spawn(process.execPath, ['scripts/serve-site.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
	let browser;
	try {
		await once(server.stdout, 'data');
		browser = await chromium.launch();
		// The page's policy allows no style from outside its files, and this one is only for the picture
		const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce', bypassCSP: true });
		await page.goto(`http://localhost:${PORT}/`);
		await page.addStyleTag({ content: ALIKE });
		await page.evaluate(() => document.fonts.ready);
		for (const tile of await page.locator('.bento .t:has(h3):has(.demo)').all()) {
			const [, name] = (await tile.locator('.demo').getAttribute('class')).match(/\bd-(\w+)/);
			await tile.screenshot({ path: `${OUT}${name}.png`, omitBackground: true });
		}
	}
	finally {
		await browser?.close();
		server.kill();
	}
}

mkdirSync(OUT, { recursive: true });
film();
await tiles();
console.log('assets/readme/: the film and the tiles');
