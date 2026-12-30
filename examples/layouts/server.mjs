/**
 * Areas, columns and saved layouts: the planets, to be put side by side. Run it with `npm run example:layouts`.
 *
 * What to read: `public/shell.js`, where the first layout and the saved ones are given; and here, the links with
 * `data-tabbydock-area` and `data-tabbydock-split`, which say where in the shell they open.
 */
import { serve } from '../shared/serve.mjs';

const PLANETS = {
	mercury: ['Mercury', 4879, 88, 0, 'A year of eighty-eight days, and hardly any air to hold the warmth of one of them.', ['#cfc6bb', '#8d8379', '#3c3631']],
	venus: ['Venus', 12104, 225, 0, 'The hottest, under clouds that never part. It turns the other way, slower than it goes round.', ['#fbe7bd', '#d9a55b', '#6b4116']],
	earth: ['Earth', 12756, 365, 1, 'The only one known to have a kettle on.', ['#bfe6ff', '#2f7fc1', '#0c2c54']],
	mars: ['Mars', 6792, 687, 2, 'Rust, dust, and a mountain about two and a half times as high as Everest.', ['#ffc9a3', '#c1552d', '#4a1a0e']],
	jupiter: ['Jupiter', 142984, 4331, null, 'Bands of cloud, and a storm that has been watched for centuries.', ['#fbead3', '#c99c73', '#5a3c2a']],
	saturn: ['Saturn', 120536, 10747, null, 'Its rings are wide enough to reach most of the way to the Moon, and thin as a tall house.', ['#fdf0cd', '#d8b878', '#63502c']],
	uranus: ['Uranus', 51118, 30589, null, 'It rolls along on its side, with summers of twenty years.', ['#e6fbfb', '#8fd0d6', '#285a66']],
	neptune: ['Neptune', 49528, 59800, null, 'Found with arithmetic before anyone saw it.', ['#bcd4ff', '#3f66d6', '#131f5c']],
};
const names = Object.keys(PLANETS);

function planet(slug, size = 400) {
	const [, , , , , [light, middle, dark]] = PLANETS[slug];
	const bands = { jupiter: [30, 46, 62, 80, 104, 126, 148, 166], saturn: [48, 72, 98, 128, 150], venus: [60, 90, 124], neptune: [70, 120], uranus: [] }[slug] ?? [];
	const ring = (d, width, opacity) => `<path d="${d}" fill="none" stroke="${light}" stroke-width="${width}" opacity="${opacity}"/>`;
	const back = 'M-22 122A126 34 -12 0 1 222 78', front = 'M-22 122A126 34 -12 0 0 222 78';
	return `<svg class="planet" viewBox="-50 -10 300 220" width="${size}" aria-hidden="true"><defs>
	<radialGradient id="${slug}" cx="0.34" cy="0.3" r="0.8"><stop offset="0" stop-color="${light}"/><stop offset="0.5" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
	<clipPath id="${slug}-edge"><circle cx="100" cy="100" r="88"/></clipPath><filter id="${slug}-soft"><feGaussianBlur stdDeviation="5"/></filter></defs>
	${slug === 'saturn' ? ring(back, 13, 0.55) + ring('M-36 125A141 40 -12 0 1 236 75', 4, 0.35) : ''}
	<circle cx="100" cy="100" r="88" fill="url(#${slug})"/>
	<g clip-path="url(#${slug}-edge)">${bands.map((y, index) => `<path d="M0 ${y}q50 ${8 + index % 3 * 3} 100 0t100 0" fill="none" stroke="${index % 2 ? light : dark}" stroke-width="${6 + index % 3 * 3}" opacity="0.24" filter="url(#${slug}-soft)"/>`).join('')}
	${slug === 'jupiter' ? '<ellipse cx="132" cy="133" rx="17" ry="9" fill="#b8492c" opacity="0.75"/>' : ''}
	${slug === 'earth' ? '<path d="M52 52q26 -14 40 2t-8 26t-22 24t-22 -24t12 -28ZM118 84q30 -8 36 14t-14 40t-24 -20t2 -34ZM76 142q20 -6 22 10t-18 14Z" fill="#5da05c" opacity="0.85"/><path d="M20 74q50 -14 80 0t90 -4M10 128q60 14 100 0t90 6" fill="none" stroke="#fff" stroke-width="7" opacity="0.4" filter="url(#earth-soft)"/>' : ''}
	${['mercury', 'mars'].includes(slug) ? [[60, 70, 13], [118, 56, 8], [132, 112, 17], [78, 136, 10], [96, 96, 6], [52, 108, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dark}" opacity="0.22"/>`).join('') : ''}</g>
	${slug === 'saturn' ? ring(front, 13, 0.9) + ring('M-36 125A141 40 -12 0 0 236 75', 4, 0.6) : ''}</svg>`;
}

const page = (title, body, className = '') => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
<script src="/tabbydock/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/examples.css">
<link rel="stylesheet" href="/space.css">
<main class="${className}">${body}</main>
</html>`;

const SHELL = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Planets</title>
<link rel="stylesheet" href="/tabbydock/tabbydock.css">
<link rel="stylesheet" href="/shell.css">
<script type="module" src="/shell.js"></script>
<body><div id="shell"></div></body>
</html>`;

const number = value => value.toLocaleString('en');

function route(path) {
	if (path === '/')
		return page('Planets', `
<h1>Put two worlds side by side</h1>
<p class="quiet">Choose one to see it here. Its second button opens it in a column beside this one.</p>
<ul class="planets">${names.map(slug => `<li><a href="/${slug}">${planet(slug, 150)}<span>${PLANETS[slug][0]}</span></a><a class="button" href="/${slug}" data-tabbydock-split="right" aria-label="${PLANETS[slug][0]}, beside">Beside</a></li>`).join('')}</ul>
<p class="quiet">Drag a tab by its name to a side of a page, to the middle of another, into the gap between two, or to any edge of the shell, which it then takes from end to end. Then name the arrangement with the first button at the bottom right.</p>`, 'wide');
	if (path === '/sizes')
		return page('To scale', `<ul class="scale" aria-label="The planets by their width">${names.map(slug => {
			const [name, width] = PLANETS[slug];
			const size = Math.max(3, width / 142984 * 180);
			return `<li><a href="/${slug}"><svg width="${size.toFixed(0)}" height="${size.toFixed(0)}" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="${PLANETS[slug][5][1]}"/></svg><span>${name}</span></a></li>`;
		}).join('')}</ul>`, 'wide');
	if (path === '/years')
		return page('Years', `<h2>How long is a year?</h2><table>${names.map(slug => {
			const [name, , days] = PLANETS[slug];
			return `<tr><th scope="row"><a href="/${slug}">${name}</a></th><td>${days < 700 ? number(days) + ' days' : (days / 365.25).toFixed(days < 5000 ? 1 : 0) + ' years'}</td></tr>`;
		}).join('')}</table>`);
	const found = PLANETS[path.slice(1)];
	if (!found)
		return null;
	const slug = path.slice(1);
	const [name, width, days, moons, text] = found;
	const next = names[(names.indexOf(slug) + 1) % names.length];
	return page(name, `
${planet(slug)}
<h1>${name}</h1>
<p>${text}</p>
<dl><div><dt>Across</dt><dd>${number(width)} km</dd></div><div><dt>A year</dt><dd>${number(days)} days</dd></div><div><dt>Moons</dt><dd>${moons ?? 'Many, and more are found'}</dd></div></dl>
<div class="row"><a class="button" href="/${next}">On to ${PLANETS[next][0]}</a><a class="button" href="/${next}" data-tabbydock-split="right">${PLANETS[next][0]} beside it</a></div>`, 'world');
}

const here = path => new URL(path, import.meta.url);
serve({
	name: 'Areas, columns and saved layouts', port: 4311, shell: () => SHELL, route,
	files: { '/shell.js': here('public/shell.js'), '/shell.css': here('public/shell.css'), '/space.css': here('public/space.css'), '/examples.css': here('../shared/examples.css') },
});
