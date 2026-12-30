/**
 * What each address of the garden answers. Nothing here needs a server: `server.mjs` gives it to one, and the project's
 * website to a service worker.
 */
import { CHORES, houseBySlug, HOUSES, isThirsty, JOURNAL, plantBySlug, PLANTS, readingAt } from './data.mjs';
import * as pages from './pages.mjs';
import { base } from './where.mjs';

/** The files of `public/`, each at its name */
export const FILES = ['look.js', 'look.css', 'app.js', 'app.css', 'icons.svg', 'shell.js', 'shell.css', 'spanish.js', 'settings.js', 'readings.js', 'tour.js'];

/** The page of the shell, from `shell.html` */
export const shellOf = html => html.replaceAll('{{base}}', base);

/** Back to where a form was sent from, when that is a path of this site */
const backTo = (form, usual) => /^\/(?!\/)[\w/-]*$/.test(form.get('back') ?? '') ? form.get('back') : usual;

/** The answer to [path], which is written from the garden's own root whatever [base] is */
export function route(path, { query, form }) {
	const [, section, slug, action] = path.split('/');
	const plant = section === 'plants' && slug ? plantBySlug(slug) : null;

	if (form) {
		if (plant && action === 'water') {
			plant.last = 0;
			return { redirect: backTo(form, base + '/plants/' + plant.slug) + '?watered=1' };
		}
		if (plant && action === 'edit') {
			const values = { name: (form.get('name') ?? '').trim().slice(0, 80), note: (form.get('note') ?? '').trim().slice(0, 1000), every: Number(form.get('every')) };
			if (!values.name)
				return { status: 422, html: pages.editPlant(plant, values, 'A plant needs a name') };
			Object.assign(plant, values, { every: Math.min(60, Math.max(1, Math.round(values.every) || 1)) });
			return { redirect: base + '/plants/' + plant.slug + '?saved=1' };
		}
		if (path === '/journal') {
			const text = (form.get('text') ?? '').trim().slice(0, 500);
			if (text)
				JOURNAL.unshift({ plant: form.get('plant') ?? '', day: 'Just now', text });
			return { redirect: base + '/journal?written=1' };
		}
		if (path === '/round') {
			const chore = CHORES.find(each => each.id === form.get('chore'));
			if (chore)
				chore.isDone = form.get('done') === '1';
			return { json: {} };
		}
		if (path === '/water-all') {
			PLANTS.filter(isThirsty).forEach(each => each.last = 0);
			return { json: {} };
		}
		return null;
	}

	if (plant)
		return action === 'edit' ? pages.editPlant(plant) : action ? null : pages.plant(plant, { watered: query.has('watered'), saved: query.has('saved') });
	const house = query.get('house') ?? '';
	switch (path) {
		case '/': return pages.today({ watered: query.has('watered') });
		case '/plants': return pages.plants({ house, query: query.get('q') ?? '' });
		case '/map': return pages.map({ house });
		case '/journal': return pages.journal({ written: query.has('written') });
		case '/round': return pages.round();
		case '/readings': return pages.readings({ house });
		case '/look': return pages.look();
		case '/tour': return pages.tour();
		case '/hues.css': return { css: pages.hues() };
		case '/counts.json': return { json: { chores: CHORES.filter(chore => !chore.isDone).length, thirsty: PLANTS.filter(isThirsty).length } };
		case '/readings.json': {
			// An hour, a reading each half minute; and the one of now
			const chosen = houseBySlug(house) ?? HOUSES[0];
			const now = Date.now();
			const from = Math.floor(now / 30_000) * 30_000;
			return { json: [...Array.from({ length: 120 }, (_, index) => readingAt(chosen, from - (119 - index) * 30_000)), readingAt(chosen, now)] };
		}
		case '/search.json': {
			const wanted = (query.get('q') ?? '').trim().toLowerCase();
			return {
				json: wanted.length < 2 ? [] : PLANTS
					.filter(each => `${each.name} ${each.latin} ${each.origin}`.toLowerCase().includes(wanted))
					.map(each => ({ title: each.name, detail: each.latin, icon: 'leaf', address: base + '/plants/' + each.slug })),
			};
		}
		default: return null;
	}
}
