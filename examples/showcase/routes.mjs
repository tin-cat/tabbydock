/**
 * What each address of the archive answers. Nothing here needs a server: `server.mjs` gives it to one, and the project's
 * website to a service worker.
 */
import { filmBySlug, FILMS } from './data.mjs';
import * as pages from './pages.mjs';
import { base } from './where.mjs';

/** The files of `public/`, each at its name */
export const FILES = ['app.js', 'app.css', 'look.js', 'look.css', 'settings.js', 'player.js', 'icons.svg', 'shell.js', 'shell.css', 'spanish.js', ...FILMS.map(film => 'posters/' + film.poster)];

/** The page of the shell, from `shell.html` */
export const shellOf = html => html.replaceAll('{{base}}', base).replace('{{films}}', `${FILMS.length} films, ${FILMS[0].year} to ${FILMS.at(-1).year}`);

/** The answer to [path], which is written from the archive's own root whatever [base] is */
export function route(path, { query, form }) {
	const [, section, slug, action] = path.split('/');
	const film = ['films', 'watch'].includes(section) && slug ? filmBySlug(slug) : null;

	if (form) {
		if (!film || section !== 'films')
			return null;
		if (action === 'rate') {
			const given = Number(form.get('stars'));
			if (![1, 2, 3, 4, 5].includes(given))
				return null;
			// The same star again takes the rating away
			film.stars = film.stars === given ? 0 : given;
		}
		else if (action === 'list')
			film.isListed = !film.isListed;
		else
			return null;
		return { redirect: `${base}/films/${film.slug}?changed=1` };
	}

	if (film && !action)
		return section === 'watch' ? pages.watch(film) : pages.film(film, { isChanged: query.has('changed') });
	switch (path) {
		case '/': return pages.all({ decade: Number(query.get('decade')) || 0 });
		case '/watchlist': return pages.watchlist();
		case '/rated': return pages.rated();
		case '/timeline': return pages.timeline();
		case '/look': return pages.look();
		case '/counts.json': return { json: { listed: FILMS.filter(each => each.isListed).length } };
		case '/search.json': {
			const wanted = (query.get('q') ?? '').trim().toLowerCase();
			return {
				json: wanted.length < 2 ? [] : FILMS
					.filter(each => `${each.title} ${each.director} ${each.year}`.toLowerCase().includes(wanted))
					.map(each => ({ title: each.title, detail: `${each.year}, ${each.director}`, icon: 'film', address: `${base}/films/${each.slug}` })),
			};
		}
		default: return null;
	}
}
