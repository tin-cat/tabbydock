/** The garden's pages: ordinary ones, that a browser shows by themselves too. What each does with the shell is in its HTML */
import { CHORES, houseBySlug, HOUSES, isThirsty, JOURNAL, plantBySlug, PLANTS, readingAt, whenWatered } from './data.mjs';
import { drawing } from './drawings.mjs';
import { escape } from '../shared/html.mjs';
import { base } from './where.mjs';

const icon = name => `<svg class="icon" aria-hidden="true"><use href="${base}/icons.svg#${name}"/></svg>`;
const thirsty = () => PLANTS.filter(isThirsty);
/** Said by the page that a change leads to, and passed on to the other tabs */
const said = text => text ? `<p class="said" role="status">${text}</p>` : '';

/**
 * [shows]: what of the garden the page shows (`plants`, `chores`, `journal`): when another tab changes one of them, the
 * shell loads this page again. [changed]: what the form that led here has changed. [attention]: how many things wait
 * in it, or '' for a mark alone.
 */
function page({ title, icon: name, body, attention = 0, className = '', shows = [], changed = [], scripts = [] }) {
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
<meta name="tabbydock-icon" content="${name}">
<meta name="tabbydock-attention" content="${attention}">
<meta name="tabbydock-shows" content="${shows.join(' ')}">
<meta name="tabbydock-changed" content="${changed.join(' ')}">
<script src="${base}/look.js"></script>
<script src="${base}/tabbydock/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="${base}/look.css">
<link rel="stylesheet" href="${base}/app.css">
<link rel="stylesheet" href="${base}/hues.css">
${['app', ...scripts].map(script => `<script src="${base}/${script}.js" defer></script>`).join('\n')}
</head>
<body>
<main class="${className}">
${body}
</main>
</body>
</html>`;
}

/** The colour of each plant, as classes: the page's policy allows no style written in the HTML */
export const hues = () => [...new Set(PLANTS.map(plant => plant.hue))].map(hue => `.hue-${hue}{--hue:${hue}}`).join('\n');

export function today({ watered }) {
	const due = thirsty();
	const hour = new Date().getHours();
	const greeting = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	const star = due[0] ?? PLANTS[15];
	return page({
		title: 'Today', icon: 'sun', shows: ['plants', 'chores'], changed: watered ? ['plants'] : [], attention: due.length, body: `
<section class="hero hue-${star.hue}">
	<div class="hero-words">
		<h1>${greeting}</h1>
		<p class="lead">${due.length === 0 ? 'Every plant has had its water. The garden opens at ten.' : due.length === 1 ? 'One plant is waiting for water.' : `${due.length} plants are waiting for water.`} ${escape(star.name)}: ${escape(star.note.split('. ')[0].toLowerCase())}.</p>
		<div class="actions">
			<a class="button main" href="${base}/plants/${star.slug}">See the ${escape(star.name.toLowerCase())}</a>
			<a class="button" href="${base}/tour">${icon('compass')}Take the tour</a>
		</div>
	</div>
	${drawing(star)}
</section>
${watered ? said('Watered. The round on the right has it too.') : ''}
<h2>Waiting for water</h2>
${due.length ? `<ul class="thirsty">${due.map(plant => `
	<li>
		<span class="plate hue-${plant.hue}">${drawing(plant)}</span>
		<span><a href="${base}/plants/${plant.slug}">${escape(plant.name)}</a><br><span class="quiet">${houseBySlug(plant.house).name}, bed ${plant.bed}</span></span>
		<form method="post" action="${base}/plants/${plant.slug}/water"><input type="hidden" name="back" value="${base}/"><button aria-label="Water the ${escape(plant.name.toLowerCase())}">${icon('drop')}Water</button></form>
	</li>`).join('')}</ul>` : '<p class="all-well">Nothing is. Come back tomorrow, or water something again from its own page.</p>'}
<h2>Under glass and out</h2>
<div class="houses">${HOUSES.map(house => {
			const now = readingAt(house, Date.now());
			return `<a href="${base}/plants?house=${house.slug}"><span>${house.name}</span><strong>${now.warmth.toFixed(1)}°</strong><span class="quiet">${Math.round(now.damp)}% humidity</span></a>`;
		}).join('')}</div>
<h2>From the journal</h2>
<ul class="entries">${JOURNAL.slice(0, 2).map(entry).join('')}</ul>`,
	});
}

export function plants({ house, query }) {
	const wanted = query.trim().toLowerCase();
	const found = PLANTS.filter(plant => (!house || plant.house === house) && `${plant.name} ${plant.latin} ${plant.origin}`.toLowerCase().includes(wanted));
	const chosen = houseBySlug(house);
	return page({
		title: chosen ? chosen.name : 'Plants', icon: 'leaf', shows: ['plants'], body: `
<h1>${chosen ? chosen.name : 'The collection'}</h1>
<p class="lead">${chosen ? chosen.kind + '.' : 'Eighteen plants, each drawn by a few lines of code.'} Hold <kbd>Ctrl</kbd> and choose several: each opens in a tab behind this one.</p>
<div class="filters">
	<a class="chip" href="${base}/plants"${chosen ? '' : ' aria-current="page"'}>All</a>
	${HOUSES.map(each => `<a class="chip" href="${base}/plants?house=${each.slug}"${each === chosen ? ' aria-current="page"' : ''}>${each.name}</a>`).join('')}
	<form action="${base}/plants"><input type="search" name="q" value="${escape(query)}" placeholder="Name or origin" aria-label="Find a plant by its name or origin"></form>
</div>
${found.length ? `<ul class="gallery">${found.map(plant => `
	<li><a href="${base}/plants/${plant.slug}">
		<span class="plate hue-${plant.hue}">${drawing(plant)}${isThirsty(plant) ? `<span class="drop" title="Waiting for water">${icon('drop')}</span>` : ''}</span>
		<strong>${escape(plant.name)}</strong><span class="latin">${escape(plant.latin)}</span>
	</a></li>`).join('')}</ul>` : `<p class="all-well">No plant is called that, or comes from there. <a href="${base}/plants">See them all</a></p>`}`,
	});
}

export function plant(plant, { watered, saved }) {
	const house = houseBySlug(plant.house);
	const mates = PLANTS.filter(each => each.house === plant.house);
	const next = mates[(mates.indexOf(plant) + 1) % mates.length];
	const other = PLANTS[(PLANTS.indexOf(plant) + 7) % PLANTS.length];
	const entries = JOURNAL.filter(each => each.plant === plant.slug);
	return page({
		title: plant.name, icon: 'leaf', shows: ['plants', 'journal'], changed: watered || saved ? ['plants'] : [], attention: isThirsty(plant) ? '' : 0, body: `
${said(watered ? `Watered just now. Next time: ${plant.every === 1 ? 'tomorrow' : `in ${plant.every} days`}.` : saved ? 'Saved.' : '')}
<div class="plant">
	<div class="plate hue-${plant.hue}">${drawing(plant)}</div>
	<div>
		<h1>${escape(plant.name)}</h1>
		<p class="latin">${escape(plant.latin)}</p>
		<p class="note">${escape(plant.note)}</p>
		<div class="actions">
			<form method="post" action="${base}/plants/${plant.slug}/water"><button class="main" data-tabbydock-command="Water the ${escape(plant.name.toLowerCase())}" data-tabbydock-icon="drop">${icon('drop')}Water it</button></form>
			<a class="button" href="${base}/plants/${plant.slug}/edit" data-tabbydock-command="Edit its notes" data-tabbydock-icon="pencil">${icon('pencil')}Edit</a>
			<a class="button" href="${base}/plants/${other.slug}" data-tabbydock-split="right" data-tabbydock-command="Compare it with the ${escape(other.name.toLowerCase())}" data-tabbydock-icon="beside">${icon('beside')}Compare</a>
		</div>
		<dl class="facts">
			<div><dt>Lives in</dt><dd><a href="${base}/plants?house=${house.slug}">${house.name}</a>, bed ${plant.bed}</dd></div>
			<div><dt>Comes from</dt><dd>${escape(plant.origin)}</dd></div>
			<div><dt>Watered</dt><dd>${whenWatered(plant.last)}, every ${plant.every === 1 ? 'day' : plant.every + ' days'}</dd></div>
		</dl>
		<meter min="0" max="${plant.every}" value="${Math.max(0, plant.every - plant.last)}" title="Water left until the next time"></meter>
		<p class="actions"><a href="${base}/plants/${next.slug}">Next in the house: ${escape(next.name)}</a></p>
	</div>
</div>
${entries.length ? `<h2>In the journal</h2><ul class="entries">${entries.map(entry).join('')}</ul>` : ''}`,
	});
}

export function editPlant(plant, values = plant, problem = '') {
	return page({
		title: 'Edit ' + plant.name, icon: 'pencil', body: `
<h1>${escape(plant.name)}</h1>
<p class="lead">Change something and look at the tab: it now has a dot. Close it, and the shell asks first.</p>
<form method="post" action="${base}/plants/${plant.slug}/edit" data-tabbydock-unsaved${problem ? '="now"' : ''}>
	<label class="field">Name<input name="name" value="${escape(values.name)}" autocomplete="off"${problem ? ' aria-invalid="true" aria-describedby="problem"' : ''}>${problem ? `<span class="problem" id="problem">${problem}</span>` : ''}</label>
	<label class="field">Notes on its care<textarea name="note" rows="5">${escape(values.note)}</textarea></label>
	<label class="field">Days between waterings<input name="every" type="number" min="1" max="60" value="${escape(values.every)}"></label>
	<div class="actions"><button class="main">Save</button><button type="reset">Undo changes</button><a class="button" href="${base}/plants/${plant.slug}">Back to the plant</a></div>
</form>`,
	});
}

function entry({ plant: slug, day, text }) {
	const plant = plantBySlug(slug);
	return `<li><p>${escape(text)}</p><p class="quiet">${day}${plant ? `, <a href="${base}/plants/${slug}">${escape(plant.name)}</a>` : ''}</p></li>`;
}

export function journal({ written }) {
	return page({
		title: 'Journal', icon: 'book', shows: ['journal'], changed: written ? ['journal'] : [], body: `
<h1>Journal</h1>
${said(written ? 'Written.' : '')}
<form method="post" action="${base}/journal" data-tabbydock-unsaved>
	<label class="field">What did you see?<textarea name="text" required maxlength="500" placeholder="The first crosier is up"></textarea></label>
	<label class="field">About<select name="plant"><option value="">The whole garden</option>${PLANTS.map(plant => `<option value="${plant.slug}">${escape(plant.name)}</option>`).join('')}</select></label>
	<div class="actions"><button class="main">Write it down</button></div>
</form>
<h2>Lately</h2>
<ul class="entries">${JOURNAL.map(entry).join('')}</ul>`,
	});
}

export function map({ house }) {
	const chosen = houseBySlug(house) ?? HOUSES[0];
	const place = (slug, x, y, shape, labelY) => {
		const each = houseBySlug(slug);
		const count = thirsty().filter(plant => plant.house === slug).length;
		return `<a href="${base}/map?house=${slug}"${each === chosen ? ' aria-current="page"' : ''} aria-label="${each.name}${count ? `, ${count} waiting for water` : ''}"><g transform="translate(${x} ${y})">${shape}<text y="${labelY}">${each.name}</text>${count ? `<circle class="count" cx="52" cy="-44" r="12"/><text class="number" x="52" y="-39.5">${count}</text>` : ''}</g></a>`;
	};
	const ribs = d => `<path class="ribs" d="${d}"/>`;
	const trees = [[70, 80, 24], [102, 62, 17], [60, 420, 26], [96, 446, 18], [730, 70, 26], [700, 46, 16], [742, 420, 24], [710, 452, 20], [396, 44, 18], [424, 60, 13], [250, 454, 20], [540, 462, 17], [36, 250, 17], [770, 246, 18]];
	return page({
		title: 'Map', icon: 'map', shows: ['plants'], body: `
<h1>The garden from above</h1>
<div class="map-page">
<svg class="map" viewBox="0 0 800 500" role="group" aria-label="Map of the garden">
	<rect class="lawn" width="800" height="500"/>
	<path class="bed" d="M150 214Q240 176 300 250T240 330Q150 320 150 214ZM520 214Q600 160 660 236T560 330Q500 300 520 214Z"/>
	<path class="way" stroke-width="22" d="M400 500V330M400 170V120M400 250H200M400 250H620M200 250V130M200 250V372M620 250V130M620 250V372M400 120H200M400 120H620"/>
	<circle class="way" stroke-width="22" cx="400" cy="250" r="70"/>
	<path class="pond" d="M556 372Q560 326 624 328T704 372Q704 430 626 426T556 372Z"/>
	<path class="ripple" d="M580 366q12 -8 24 0t24 0t24 0M612 398q12 -8 24 0t24 0"/>
	${trees.map(([x, y, r]) => `<circle class="tree" cx="${x}" cy="${y}" r="${r}"/>`).join('')}
	${place('palm-house', 400, 250, `<path class="glass" d="M-26 -62H26L62 -26V26L26 62H-26L-62 26V-26Z"/>${ribs('M0 -62V62M-62 0H62M-44 -44L44 44M44 -44L-44 44')}<circle class="glass" r="20"/>`, 84)}
	${place('fern-gully', 200, 116, `<path class="glass" d="M-72 -34H72V34H-72Z"/>${ribs('M-72 0H72M-48 -34V34M-24 -34V34M0 -34V34M24 -34V34M48 -34V34')}`, 56)}
	${place('desert-house', 620, 116, `<path class="glass" d="M-72 -34H40A34 34 0 0 1 40 34H-72Z"/>${ribs('M-72 0H74M-48 -34V34M-24 -34V34M0 -34V34M24 -34V34M40 -34V34')}`, 56)}
	${place('orchid-room', 200, 372, `<path class="glass" d="M-60 -36H60V36H-60Z"/>${ribs('M-60 -12H60M-60 12H60M-30 -36V36M0 -36V36M30 -36V36')}`, 58)}
	${place('water-garden', 630, 374, `<path class="glass" d="M-30 -20H30V20H-30Z"/>${ribs('M-30 0H30M-10 -20V20M10 -20V20')}`, 72)}
	${place('alpine-terrace', 400, 98, `<path class="glass" d="M-66 -20Q0 -46 66 -20V14Q0 -12 -66 14Z"/>${ribs('M-44 -27V7M-22 -32V2M0 -33V1M22 -32V2M44 -27V7')}`, 34)}
</svg>
<section>
	<h2 class="map-title">${chosen.name}</h2>
	<p class="quiet">${chosen.kind}</p>
	<ul class="map-list">${PLANTS.filter(plant => plant.house === chosen.slug).map(plant => `
		<li><a href="${base}/plants/${plant.slug}" target="_blank"><span class="plate hue-${plant.hue}">${drawing(plant)}</span><span>${escape(plant.name)}<br><span class="quiet">Bed ${plant.bed}${isThirsty(plant) ? ', waiting for water' : ''}</span></span></a></li>`).join('')}</ul>
</section>
</div>`,
	});
}

export function round() {
	const due = thirsty();
	const done = CHORES.filter(chore => chore.isDone).length;
	const share = done / CHORES.length;
	return page({
		title: "Today's round", icon: 'round', className: 'round', shows: ['plants', 'chores'], body: `
<header class="round-head">
	<svg class="ring" viewBox="0 0 60 60" role="img" aria-label="${done} of ${CHORES.length} done"><circle cx="30" cy="30" r="25"/><circle class="done" cx="30" cy="30" r="25" pathLength="100" stroke-dasharray="${Math.round(share * 100)} 100"${done ? '' : ' visibility="hidden"'}/><text x="30" y="30">${done}/${CHORES.length}</text></svg>
	<div><h1>Today's round</h1><p class="quiet">${done === CHORES.length ? 'All done. Put the kettle on.' : 'Tick them off as you go'}</p></div>
</header>
<ul class="chores">${CHORES.map(chore => `
	<li><label><input type="checkbox" value="${chore.id}" data-chore${chore.isDone ? ' checked' : ''}><span>${escape(chore.text)}</span></label></li>`).join('')}</ul>
<h2>Water</h2>
${due.length ? `<ul class="chores">${due.map(plant => `
	<li class="to-water"><a href="${base}/plants/${plant.slug}">${escape(plant.name)}</a><form method="post" action="${base}/plants/${plant.slug}/water"><input type="hidden" name="back" value="${base}/round"><button aria-label="Water the ${escape(plant.name.toLowerCase())}">${icon('drop')}</button></form></li>`).join('')}</ul>` : '<p class="quiet">Every plant has had its water.</p>'}`,
	});
}

export function readings({ house }) {
	const chosen = houseBySlug(house) ?? HOUSES[0];
	const chart = (key, name, unit) => `<figure class="chart" data-chart="${key}" data-unit="${unit}"><figcaption><span>${name}</span><strong></strong></figcaption></figure>`;
	return page({
		title: 'Readings', icon: 'gauge', className: 'readings', scripts: ['readings'], body: `
<div class="readings-head">
	${HOUSES.map(each => `<a class="chip" href="${base}/readings?house=${each.slug}"${each === chosen ? ' aria-current="page"' : ''}>${each.name}</a>`).join('')}
	<button class="chip" type="button" data-as-table aria-pressed="false">As a table</button>
</div>
<div class="charts" data-house="${chosen.slug}">${chart('warmth', 'Temperature', '°')}${chart('damp', 'Humidity', '%')}${chart('light', 'Light', ' klx')}</div>
<table class="table" hidden><thead><tr><th scope="col">Time</th><th scope="col">Temperature, °C</th><th scope="col">Humidity, %</th><th scope="col">Light, klx</th></tr></thead><tbody></tbody></table>`,
	});
}

export function look() {
	const radio = (name, value, label, className, inner = '') => `<label class="${className} ${value}"><input type="radio" name="${name}" value="${value}">${inner || label}</label>`;
	const sample = value => `<label class="swatch" data-accent="${value}"><input type="radio" name="accent" value="${value}">${value[0].toUpperCase() + value.slice(1)}</label>`;
	const slider = (name, label, min, max, step, unit) => `<label><span>${label}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"><output></output></label>`;
	return page({
		title: 'Look and feel', icon: 'look', className: 'settings', scripts: ['settings'], body: `
<h1>Look and feel</h1>
<p class="lead">Every change is made at once, in the shell and in each of its tabs. All of it is CSS variables and options an application sets for itself.</p>
<section><h2>Style</h2><p class="quiet">Four ways to dress the same window</p><div class="styles">
	${[['glasshouse', 'Glasshouse', 'Columns as cards, tabs as pills'], ['herbarium', 'Herbarium', 'Tinted paper and fine rules'], ['studio', 'Studio', 'The shell as it comes'], ['tabler', 'Tabler', 'The skin for Tabler applications']].map(([value, name, about]) => radio('style', value, name, '', `<strong>${name}</strong><span>${about}</span>`)).join('')}
</div></section>
<section><h2>Light or dark</h2><p class="quiet">Also with <kbd data-keys="Own+D"></kbd></p><div class="choices">
	${[['system', 'As the system'], ['light', 'Light'], ['dark', 'Dark']].map(([value, name]) => radio('mode', value, name, 'chip')).join('')}
</div></section>
<section><h2>Accent</h2><p class="quiet">The tab worked in, the lines, the buttons. A desktop with a colour of its own keeps it</p><div class="accents">
	${[['Vivid', ['poppy', 'marigold', 'clover', 'kingfisher', 'cornflower', 'crocus', 'fuchsia']], ['Light', ['coral', 'sunflower', 'lime', 'mint', 'sky', 'wisteria', 'blossom']], ['Quiet', ['fern', 'iris', 'clay', 'lagoon', 'pollen']]].map(([name, accents]) => `<div role="group" aria-label="${name}"><h3>${name}</h3><div class="choices">${accents.map(sample).join('')}</div></div>`).join('')}
</div></section>
<section><h2>Background</h2><p class="quiet">Its tone is made from the accent, unless you choose another</p><div class="tones">
	<div class="choices">${[['accent', 'Accent'], ...['leaf', 'lake', 'dusk', 'heather', 'petal', 'sand'].map(value => [value, value[0].toUpperCase() + value.slice(1)])].map(([value, name]) => `<label class="swatch tone" data-tone="${value}"><input type="radio" name="tone" value="${value}">${name}</label>`).join('')}</div>
	<div class="sliders">${slider('tint', 'Strength', 0, 250, 10, '%')}</div>
</div></section>
<section><h2>Shape</h2><p class="quiet">The space between columns shows in Glasshouse</p><div class="sliders">
	${slider('radius', 'Corners', 0, 22, 1, 'px')}${slider('gap', 'Between columns', 4, 20, 1, 'px')}${slider('size', 'Size of text', 85, 125, 5, '%')}
</div></section>
<section><h2>Height of the tabs</h2><p class="quiet">Of every strip in the shell</p><div class="choices">
	${[['compact', 'Compact'], ['normal', 'Usual'], ['roomy', 'Roomy']].map(([value, name]) => radio('density', value, name, 'chip')).join('')}
</div></section>
<section><h2>Words of the shell</h2><p class="quiet">Its menus, buttons and what it says to a screen reader</p><div class="choices">
	${[['en', 'English'], ['es', 'Español']].map(([value, name]) => radio('language', value, name, 'chip')).join('')}
</div></section>
<section><h2>Tabs out of sight sleep</h2><p class="quiet">Their pages are unloaded, and come back scrolled where they were</p><div class="choices">
	${[['10', 'After 10 seconds'], ['60', 'After a minute'], ['1800', 'After half an hour'], ['0', 'Never']].map(([value, name]) => radio('sleep', value, name, 'chip')).join('')}
</div></section>
<section><h2>Open now</h2><p class="quiet">What the shell says of itself</p><ul class="open-tabs" data-open-tabs><li class="quiet">Asking the shell</li></ul></section>
<section><h2>Start again</h2><p class="quiet">The arrangement or the look, as they came</p><div class="actions">
	<button type="button" data-do="layouts">Saved layouts</button><button type="button" data-do="resetLayout">All tabs in one strip</button><button type="button" data-reset>The look as it came</button>
</div></section>`,
	});
}

export function tour() {
	const step = (title, text, does, label = 'Show me') => `<li${does ? ` data-step="${does}"` : ''}><h2>${title}</h2><p>${text}</p>${does ? `<div class="actions"><button type="button" data-do="${does}">${label}</button></div>` : ''}</li>`;
	return page({
		title: 'Tour', icon: 'compass', scripts: ['tour'], body: `
<h1>A garden in one window</h1>
<p class="lead">Fernhollow does not exist. It is here to show what Tabbydock does with ordinary pages: every tab you see is one, in a frame of its own. Try these in any order.</p>
<ol class="tour">
	${step('Compare two plants', 'The second opens in a column beside the first. Drag the line between them, or press on it twice to share the width.', 'compare')}
	${step('Drag a tab', 'By its name: along a strip, onto the middle of a page to join it, onto one of its sides for a column or a row, into the gap between two, or to the very edge of the shell for a row or a column of its own. The same moves are in its menu, with the right button.')}
	${step('Fold what is in the way', 'Every part has an arrow at the end of its strip. A row folds to its tabs, a column to their icons, and what is around has the room. Choose a tab to open it again. With the keys, <kbd data-keys="Own+J"></kbd> folds the one you work in.', 'fold', 'Fold one')}
	${step('Find anything', 'Tabs, screens, plants, layouts, and what the page in front offers: open a plant, and it offers to be watered.', 'palette', 'Open the search')}
	${step('Keep unsaved work safe', 'Change a word in a plant\'s notes, then close its tab. The shell asks. It would not let that tab sleep, either.', 'edit')}
	${step('Take a tab to another screen', 'It opens in a window of its own, with its back and forward. Close that window and the tab comes home.', 'popOut')}
	${step('Take another desktop', 'A clean one, with this one left as it is. Their names are at the bottom: go from one to the next with <kbd data-keys="Own+G"></kbd>, back to the last with <kbd data-keys="Own+Shift+L"></kbd>, and drop a tab on a name to take it there. Press on the name of the one you are in to rename it, give it a colour or close it.', 'newDesktop', 'Open a desktop')}
	${step('See who needs you', 'A plant waiting for water has a mark on its tab, and <em>Today</em> says how many there are. So does the name of the desktop they are in. Water them, and the marks go.', 'nextAttention', 'Go to the next one')}
	${step('Save an arrangement', 'Put the tabs as you like them and give that a name. Two are there already.', 'layouts', 'See the layouts')}
	${step('Leave the mouse alone', 'Everything here has keys: go from column to column with <kbd>F6</kbd>, move a tab with <kbd data-keys="Own+Shift+ArrowRight"></kbd>.', 'shortcuts', 'List the keys')}
	${step('Dress it', 'Colours, corners, language: the whole window changes while you look.', 'look')}
	${step('Make the shell narrow', 'As narrow as a telephone. Every tab is in one strip, and the menu behind a button. Wide again, all is where it was.')}
	${step('Close it and come back', 'Reload, or close the browser. The tabs, the columns and their sizes are as you left them.')}
</ol>`,
	});
}
