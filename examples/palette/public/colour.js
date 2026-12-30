/** The page of one colour. What its buttons do, the palette offers too, while this tab is the one worked in */
const given = document.currentScript.dataset;
const colour = { hue: Number(given.hue), saturation: Number(given.saturation), light: Number(given.light) };
const value = document.querySelector('.value');

const written = ({ hue, saturation, light }) => `hsl(${hue} ${saturation}% ${light}%)`;

function draw() {
	const root = document.documentElement;
	root.style.setProperty('--colour', written(colour));
	// Letters that can be read on it, as the browser itself judges the colour
	const [red, green, blue] = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number);
	const linear = part => (part / 255) ** 2.2;
	root.classList.toggle('is-light', 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue) > 0.18);
	value.textContent = written(colour);
	document.querySelector('.steps').replaceChildren(...[14, 26, 38, 50, 62, 74, 86, 95].map(light => {
		const step = document.createElement('li');
		step.style.background = written({ ...colour, light });
		step.title = written({ ...colour, light });
		return step;
	}));
}

const actions = {
	lighter: { title: 'Make it lighter', keywords: 'pale up', run: () => colour.light = Math.min(96, colour.light + 6) },
	darker: { title: 'Make it darker', keywords: 'deep down', run: () => colour.light = Math.max(6, colour.light - 6) },
	across: { title: 'Go across the colour wheel', keywords: 'complement opposite', run: () => colour.hue = (colour.hue + 180) % 360 },
	copy: { title: 'Copy its value', keywords: 'clipboard hsl', run: copy },
};

async function copy() {
	try {
		await navigator.clipboard.writeText(written(colour));
		value.textContent = 'Copied: ' + written(colour);
	}
	catch {
		value.textContent = 'The browser did not let it be copied: ' + written(colour);
	}
}

function run(name) {
	actions[name].run();
	if (name !== 'copy')
		draw();
}

document.addEventListener('click', event => {
	const name = event.target.closest('[data-do]')?.dataset.do;
	if (name)
		run(name);
});
TabbydockPage.setCommands(Object.entries(actions).map(([name, { title, keywords }]) => ({ title, keywords, run: () => run(name) })));
draw();
