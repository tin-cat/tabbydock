/**
 * An application made with Tabler (https://tabler.io), and the shell in its skin: a workshop that mends bicycles.
 * Run it with `npm run example:tabler`.
 *
 * What to read: SHELL, below: Tabler's styles, Tabbydock's, and the skin, in that order. The shell then has the
 * colours, the letters and the corners of Tabler, and changes with them.
 */
import { escape, serve } from '../shared/serve.mjs';

const JOBS = [
	{ id: 1042, bike: 'Blue tandem', owner: 'M. Okafor', work: 'Rear wheel out of true', state: 'On the stand', days: 1, price: 38 },
	{ id: 1041, bike: 'Child\'s red cruiser', owner: 'T. Lindqvist', work: 'New chain and a bell', state: 'Ready', days: 0, price: 24 },
	{ id: 1040, bike: 'Steel tourer', owner: 'J. Moreau', work: 'Bottom bracket, full service', state: 'Waiting for parts', days: 6, price: 112 },
	{ id: 1039, bike: 'Folding commuter', owner: 'A. Banerjee', work: 'Hinge adjustment', state: 'Ready', days: 0, price: 15 },
	{ id: 1038, bike: 'Track bike', owner: 'P. Novak', work: 'Bearings, both hubs', state: 'On the stand', days: 2, price: 54 },
	{ id: 1037, bike: 'Cargo trike', owner: 'Green Grocer Co-op', work: 'Brakes, all three', state: 'Waiting for parts', days: 4, price: 96 },
];
const COLOURS = { Ready: 'green', 'On the stand': 'blue', 'Waiting for parts': 'yellow' };
const PRIMARIES = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'green', 'teal'];

const head = title => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
<script src="/theme.js"></script>
<link rel="stylesheet" href="/tabler/tabler.css">
<link rel="stylesheet" href="/tabler/tabler-themes.css">`;

const SHELL = `${head('Workshop')}
<link rel="stylesheet" href="/tabbydock/tabbydock.css">
<link rel="stylesheet" href="/tabbydock/tabbydock.tabler.css">
<script src="/tabbydock/tabbydock.global.js" defer></script>
</head>
<body>
<div data-tabbydock>
	<div class="px-2 py-1 fw-bold" data-tabbydock-brand>The Workshop</div>
	<script type="application/json">{
		"home": "/", "name": "Workshop", "storage": "workshop",
		"menu": [
			{ "items": [{ "title": "Jobs", "address": "/", "badge": ${JOBS.length} }, { "title": "Ready to collect", "address": "/ready" }] },
			{ "title": "Workshop", "items": [{ "title": "Theme", "address": "/theme", "area": "right", "single": true, "keywords": "dark colour" }] }
		]
	}</script>
</div>
</body>
</html>`;

const page = (title, body) => `${head(title)}
<script src="/tabbydock/tabbydock.page.global.js"></script>
</head>
<body>
<div class="page-body"><div class="container-xl">${body}</div></div>
</body>
</html>`;

const badge = state => `<span class="badge bg-${COLOURS[state]}-lt">${state}</span>`;
const table = jobs => `<div class="card"><div class="table-responsive"><table class="table table-vcenter card-table">
<thead><tr><th>Job</th><th>Bicycle</th><th>Work</th><th>State</th><th class="text-end">Price</th></tr></thead>
<tbody>${jobs.map(job => `<tr><td class="text-secondary">${job.id}</td><td><a href="/jobs/${job.id}">${escape(job.bike)}</a><div class="text-secondary">${escape(job.owner)}</div></td><td>${escape(job.work)}</td><td>${badge(job.state)}</td><td class="text-end">${job.price} €</td></tr>`).join('')}</tbody></table></div></div>`;

function route(path, { form }) {
	const job = JOBS.find(each => path === '/jobs/' + each.id);
	if (form && job) {
		if (form.get('state') in COLOURS)
			job.state = form.get('state');
		return { redirect: path };
	}
	if (form)
		return null;
	if (path === '/')
		return page('Jobs', `<h1 class="page-title mb-3">Jobs</h1>
<div class="row row-cards mb-3">${Object.keys(COLOURS).map(state => `<div class="col-4"><div class="card"><div class="card-body"><div class="subheader">${state}</div><div class="h1 mb-0">${JOBS.filter(each => each.state === state).length}</div></div></div></div>`).join('')}</div>
${table(JOBS)}`);
	if (path === '/ready')
		return page('Ready to collect', `<h1 class="page-title mb-3">Ready to collect</h1>${table(JOBS.filter(each => each.state === 'Ready'))}`);
	if (path === '/theme')
		return page('Theme', `<h2 class="mb-3">Theme</h2>
<p class="text-secondary">These are Tabler's own settings. The shell follows because its skin is made of Tabler's variables.</p>
<div class="btn-group w-100 mb-3" role="group" aria-label="Light or dark"><button class="btn" data-set="theme" data-value="light">Light</button><button class="btn" data-set="theme" data-value="dark">Dark</button></div>
<div class="d-flex flex-wrap gap-2">${PRIMARIES.map(name => `<button class="btn btn-icon bg-${name}" data-set="primary" data-value="${name}" aria-label="${name}"></button>`).join('')}</div>`);
	return job ? page(job.bike, `<div class="card"><div class="card-header"><h1 class="card-title">${escape(job.bike)}</h1><div class="card-actions">${badge(job.state)}</div></div>
<div class="card-body"><div class="datagrid">${[['Job', job.id], ['Owner', job.owner], ['Work', job.work], ['Price', job.price + ' €'], ['In the workshop', job.days === 1 ? 'One day' : job.days ? job.days + ' days' : 'Since today']].map(([name, value]) => `<div class="datagrid-item"><div class="datagrid-title">${name}</div><div class="datagrid-content">${escape(value)}</div></div>`).join('')}</div></div>
<form class="card-footer d-flex gap-2 flex-wrap" method="post">${Object.keys(COLOURS).filter(state => state !== job.state).map((state, index) => `<button class="btn${index ? '' : ' btn-primary'}" name="state" value="${state}" data-tabbydock-command="Mark it: ${state.toLowerCase()}">${state}</button>`).join('')}</form></div>`) : null;
}

const here = path => new URL(path, import.meta.url);
const tabler = new URL('dist/css/', import.meta.resolve('@tabler/core/package.json'));
serve({
	name: 'An application made with Tabler', port: 4315, shell: () => SHELL, route,
	// Tabler's own styles draw ticks and arrows with pictures written in them
	policy: "img-src 'self' data:",
	files: { '/theme.js': here('public/theme.js'), '/tabler/tabler.css': new URL('tabler.min.css', tabler), '/tabler/tabler-themes.css': new URL('tabler-themes.min.css', tabler) },
});
