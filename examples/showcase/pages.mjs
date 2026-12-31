/** The pages of the archive: ordinary HTML, with the icon of each for its tab */
import { escape } from '../shared/html.mjs';
import { DECADES, decadeOf, FILMS, length } from './data.mjs';
import { base } from './where.mjs';

/**
 * [shows]: what of the archive the page shows: when another tab changes it, the shell loads this page again. [changed]:
 * what the form that led here has changed. [script] is a file of its own, besides.
 */
const page = (title, icon, body, { className = '', shows = [], changed = [], script = '' } = {}) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="tabbydock-icon" content="${icon}">
<meta name="tabbydock-shows" content="${shows.join(' ')}">
<meta name="tabbydock-changed" content="${changed.join(' ')}">
<title>${escape(title)}</title>
<script src="${base}/look.js"></script>
<script src="${base}/app.js"></script>
<script src="${base}/tabbydock/tabbydock.page.global.js"></script>${script && `\n<script src="${base}/${script}" defer></script>`}
<link rel="stylesheet" href="${base}/look.css">
<link rel="stylesheet" href="${base}/app.css">
<main class="${className}">${body}</main>
</html>`;

/**
 * No poster is `loading="lazy"`: with some that are, a page opened as its desktop comes to the front sometimes never
 * finishes loading in Safari, and its tab goes on saying that it is.
 */
const poster = (film, className = 'poster') => `<img class="${className}" src="${base}/posters/${film.poster}" alt="">`;
const stars = count => `<span class="stars" role="img" aria-label="${count} of 5">${[1, 2, 3, 4, 5].map(each => `<i${each <= count ? ' class="on"' : ''}>★</i>`).join('')}</span>`;
const facts = film => `${film.year} · ${escape(film.director)} · ${length(film.minutes)}`;
const icon = (name, className = '') => `<svg${className && ` class="${className}"`} aria-hidden="true"><use href="${base}/icons.svg#${name}"/></svg>`;

export function all({ decade }) {
	const shown = FILMS.filter(film => !decade || decadeOf(film) === decade);
	const chip = (name, value) => `<a class="chip${value === decade ? ' is-on' : ''}" href="${base}/${value ? '?decade=' + value : ''}"${value === decade ? ' aria-current="true"' : ''}>${name}</a>`;
	return page('All films', 'film', `
<header><h1>The collection</h1><nav class="chips" aria-label="Decades">${chip('All', 0)}${DECADES.map(each => chip(each + 's', each)).join('')}</nav></header>
<ul class="grid">${shown.map(film => `<li><a href="${base}/films/${film.slug}">${poster(film)}<b>${escape(film.title)}</b><span>${film.year}${film.stars ? ' ' + stars(film.stars) : ''}</span></a></li>`).join('')}</ul>`, { shows: ['films'] });
}

export function film(film, { isChanged }) {
	const near = FILMS.filter(each => each !== film && decadeOf(each) === decadeOf(film));
	return page(film.title, 'film', `
<div class="sheet">
	${poster(film, 'poster big')}
	<div class="about">
		<h1>${escape(film.title)}</h1>
		<p class="facts">${facts(film)}</p>
		<p class="story">${escape(film.story)}</p>
		<p class="cast">With ${escape(film.cast)}</p>
		<dl><div><dt>Parallax score</dt><dd>${film.score}</dd></div><div><dt>Your rating</dt><dd>
			<form method="post" action="${base}/films/${film.slug}/rate" class="rate">${[1, 2, 3, 4, 5].map(each => `<button name="stars" value="${each}"${each <= film.stars ? ' class="on"' : ''} aria-label="${each} of 5"${each === film.stars ? ' aria-pressed="true"' : ''}>★</button>`).join('')}</form>
		</dd></div></dl>
		<div class="actions">
			<a class="button main" href="${base}/watch/${film.slug}">${icon('play')}Watch</a>
			<form method="post" action="${base}/films/${film.slug}/list"><button class="button">${film.isListed ? 'On your watchlist ✓' : 'Add to watchlist'}</button></form>
		</div>
	</div>
</div>
${near.length ? `<h2>Also from the ${decadeOf(film)}s</h2><ul class="row">${near.map(each => `<li><a href="${base}/films/${each.slug}" title="${escape(each.title)}">${poster(each)}</a></li>`).join('')}</ul>` : ''}`, { shows: ['films'], changed: isChanged ? ['films'] : [] });
}

/** Nothing is shown: pressing play gives the snow of a channel with nothing on it, drawn by `public/player.js` */
export const watch = film => page(film.title, 'play', `
${poster(film, 'backdrop')}
<div class="screen">
	${poster(film)}
	<div>
		<p class="now">Now showing</p>
		<h1>${escape(film.title)}</h1>
		<p class="facts">${facts(film)}</p>
	</div>
</div>
<canvas class="snow" width="320" height="180" aria-hidden="true"></canvas>
<canvas class="signal" width="53" height="7" role="img" aria-label="No signal"></canvas>
<div class="controls">
	<label class="play"><input type="checkbox" aria-label="Play">${icon('play', 'go')}${icon('pause', 'stop')}</label>
	<div class="track"><i></i></div>
	<span class="time">${length(film.minutes)}</span>
</div>`, { className: 'player', script: 'player.js' });

const lines = (films, detail) => `<ol class="lines">${films.map(film => `<li><a href="${base}/films/${film.slug}">${poster(film)}<span><b>${escape(film.title)}</b><small>${film.year} · ${escape(film.director)}</small></span>${detail(film)}</a></li>`).join('')}</ol>`;

export function watchlist() {
	const listed = FILMS.filter(film => film.isListed);
	return page('Watchlist', 'bookmark', `<h1>Watchlist</h1><p class="quiet">${listed.length} to watch, ${length(listed.reduce((sum, film) => sum + film.minutes, 0))} in all</p>${lines(listed, film => `<em>${length(film.minutes)}</em>`)}`, { className: 'narrow', shows: ['films'] });
}

export function rated() {
	const mine = FILMS.filter(film => film.stars).sort((one, other) => other.stars - one.stars || other.score - one.score);
	return page('Your ratings', 'star', `<h1>Your ratings</h1><p class="quiet">${mine.length} of ${FILMS.length} films rated</p>${lines(mine, film => stars(film.stars))}`, { className: 'narrow', shows: ['films'] });
}

/** Look and feel: `public/settings.js` writes each choice where `public/look.js` reads it, in the shell and in every page */
export function look() {
	const choice = (name, value, inner, tone = '') => `<label${tone && ` data-tone="${value}"`}><input type="radio" name="${name}" value="${value}">${inner}</label>`;
	const slider = (name, label, min, max, step, unit) => `<label><span>${label}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"><output></output></label>`;
	return page('Look and feel', 'sliders', `
<h1>Look and feel</h1>
<p class="quiet">Every change is made at once, in the shell and in each of its tabs. All of it is CSS variables an application sets for itself.</p>
<section><h2>Style</h2><p class="quiet">Three ways to dress the same shell</p><div class="choices styles">
	${[['cards', 'Cards', 'Columns as cards, tabs as pills'], ['studio', 'Studio', 'The shell as it comes'], ['console', 'Console', 'Hard lines, letters of one width']].map(([value, name, about]) => choice('style', value, `<b>${name}</b><span>${about}</span>`)).join('')}
</div></section>
<section><h2>Light or dark</h2><p class="quiet">The posters like the dark</p><div class="choices">
	${[['dark', 'Dark'], ['light', 'Light'], ['system', 'As the system']].map(([value, name]) => choice('mode', value, name)).join('')}
</div></section>
<section><h2>Background</h2><p class="quiet">Its tone, which can follow the colour of each desktop. A desktop's colour is changed from its own menu, on the bar below</p><div class="choices">
	${[['slate', 'Slate'], ['desktop', 'Of the desktop'], ['plum', 'Plum'], ['rust', 'Rust'], ['moss', 'Moss'], ['ocean', 'Ocean'], ['rose', 'Rose']].map(([value, name]) => choice('tone', value, name, 'tone')).join('')}
</div><div class="sliders">${slider('tint', 'Strength', 0, 300, 10, '%')}</div></section>
<section><h2>Shape</h2><p class="quiet">The space between columns shows in Cards and Console</p><div class="sliders">
	${slider('radius', 'Corners', 0, 22, 1, 'px')}${slider('gap', 'Between columns', 2, 20, 1, 'px')}${slider('size', 'Size of text', 85, 125, 5, '%')}
</div></section>
<section><h2>Height of the tabs</h2><p class="quiet">Of every strip in the shell</p><div class="choices">
	${[['compact', 'Compact'], ['normal', 'Usual'], ['roomy', 'Roomy']].map(([value, name]) => choice('density', value, name)).join('')}
</div></section>
<section><div class="actions"><button type="button" class="button" data-reset>The look as it came</button></div></section>`, { className: 'settings', script: 'settings.js' });
}

/** Every year from the first film to the last, and a little more at each end: a year's films stand on it */
export function timeline() {
	const years = Array.from({ length: FILMS.at(-1).year - FILMS[0].year + 5 }, (_, index) => FILMS[0].year - 2 + index);
	return page('Timeline', 'clock', `<ol class="timeline">${years.map(year => {
		const made = FILMS.filter(film => film.year === year);
		const stack = made.map(film => `<a href="${base}/films/${film.slug}" title="${escape(film.title)}" aria-label="${escape(film.title)}">${poster(film)}</a>`).join('');
		return `<li class="${made.length ? 'has' : year % 10 === 0 ? 'ten' : year % 5 === 0 ? 'five' : ''}">${stack && `<div class="stack">${stack}</div>`}<time>${year}</time></li>`;
	}).join('')}</ol>`, { className: 'along' });
}
