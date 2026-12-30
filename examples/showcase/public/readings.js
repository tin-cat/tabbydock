/**
 * The readings of a house over the last hour, one chart for each measure. A view that stays open: it asks for new
 * readings only while its tab is on screen, which the shell tells it.
 */
const EVERY = 2000;
/** Where the readings are asked for: beside this file, wherever the garden is on its site */
const source = new URL('readings.json', document.currentScript.src);
const charts = document.querySelector('.charts');
const table = document.querySelector('table');
const asTable = document.querySelector('[data-as-table]');
const [WIDTH, HEIGHT] = [600, 100];
let readings = [];
let timer = null;

/** How far down its figure a drawing starts */
const topOf = (figure, svg) => svg.getBoundingClientRect().top - figure.getBoundingClientRect().top;
const clock = time => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const make = (name, className) => Object.assign(document.createElement(name), { className });

/** Round numbers around the values, never closer than what can be read as a change */
function scale(values, least) {
	const [low, high] = [Math.min(...values), Math.max(...values)];
	const step = [1, 2, 5, 10, 20, 50].find(each => each * 2 >= Math.max(high - low, least)) ?? 100;
	const from = Math.max(0, Math.floor(low / step) * step);
	return { from, to: Math.max(from + step * 2, Math.ceil(high / step) * step), step };
}

function drawChart(figure) {
	const { chart: key, unit } = figure.dataset;
	const values = readings.map(each => each[key]);
	const { from, to, step } = scale(values, key === 'warmth' ? 2 : 8);
	const x = index => index / (values.length - 1) * WIDTH;
	const y = value => HEIGHT - (value - from) / (to - from) * HEIGHT;
	const line = values.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join('');
	const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);

	figure.querySelector('strong').textContent = values.at(-1) + unit;
	let svg = figure.querySelector('svg');
	if (!svg) {
		svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
		svg.setAttribute('preserveAspectRatio', 'none');
		svg.setAttribute('role', 'img');
		figure.append(svg);
		hover(figure, svg);
	}
	svg.setAttribute('aria-label', `${figure.querySelector('figcaption span').textContent} over the last hour, now ${values.at(-1)}${unit}`);
	svg.innerHTML = ticks.map(tick => `<line class="grid" x1="0" x2="${WIDTH}" y1="${y(tick)}" y2="${y(tick)}"/>`).join('')
		+ `<path class="area" d="${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z"/><path class="line" d="${line}"/>`;

	figure.querySelectorAll('.tick, .end').forEach(each => each.remove());
	const top = value => topOf(figure, svg) + svg.getBoundingClientRect().height * y(value) / HEIGHT;
	for (const tick of ticks) {
		const label = Object.assign(make('span', 'tick'), { textContent: tick });
		label.style.top = top(tick) + 'px';
		figure.append(label);
	}
	figure.scaleOf = { x, y };
}

/** The reading under the pointer: a line, a dot on the curve, and its value and time */
function hover(figure, svg) {
	const parts = ['cross', 'dot', 'tip'].map(name => make('span', name));
	const [cross, dot, tip] = parts;
	parts.forEach(part => part.hidden = true);
	figure.append(...parts);
	svg.addEventListener('pointermove', event => {
		const box = svg.getBoundingClientRect();
		const index = Math.round(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * (readings.length - 1));
		const value = readings[index][figure.dataset.chart];
		const left = index / (readings.length - 1) * box.width;
		const top = topOf(figure, svg) + figure.scaleOf.y(value) / HEIGHT * box.height;
		parts.forEach(part => {
			part.hidden = false;
			part.style.left = left + 'px';
		});
		Object.assign(cross.style, { top: topOf(figure, svg) + 'px', height: box.height + 'px' });
		dot.style.top = tip.style.top = top + 'px';
		tip.textContent = `${value}${figure.dataset.unit} at ${clock(readings[index].time)}`;
		tip.style.left = Math.min(box.width - 55, Math.max(55, left)) + 'px';
	});
	svg.addEventListener('pointerleave', () => parts.forEach(part => part.hidden = true));
}

function draw() {
	charts.querySelectorAll('.chart').forEach(drawChart);
	table.querySelector('tbody').replaceChildren(...readings.filter((_, index) => index % 10 === 0).reverse().map(({ time, warmth, damp, light }) => {
		const row = document.createElement('tr');
		row.append(...[clock(time), warmth.toFixed(1), damp, light].map(text => Object.assign(document.createElement('td'), { textContent: text })));
		return row;
	}));
}

async function ask() {
	const answer = await fetch(source + '?house=' + encodeURIComponent(charts.dataset.house));
	readings = await answer.json();
	draw();
}

function setAsking(isOn) {
	clearInterval(timer);
	timer = null;
	if (isOn) {
		void ask();
		timer = setInterval(ask, EVERY);
	}
}

asTable.addEventListener('click', () => {
	const isTable = table.hidden;
	table.hidden = !isTable;
	charts.hidden = isTable;
	asTable.setAttribute('aria-pressed', String(isTable));
	if (!isTable)
		draw();
});
new ResizeObserver(() => {
	if (readings.length && !charts.hidden)
		draw();
}).observe(charts);
TabbydockPage.on('shown', () => setAsking(true));
TabbydockPage.on('hidden', () => setAsking(false));
setAsking(true);
