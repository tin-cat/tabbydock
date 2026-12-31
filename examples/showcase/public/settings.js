/** Look and feel: each choice is written where the shell and its pages read it, and takes effect as it is made */
const main = document.querySelector('main');
/** Each style comes with its corners and its space between columns, which can then be changed */
const SHAPES = { cards: { radius: 12, gap: 8 }, studio: { radius: 6, gap: 8 }, console: { radius: 0, gap: 6 } };

function draw() {
	const now = ParallaxLook.read();
	for (const input of main.querySelectorAll('input[name]')) {
		if (input.type === 'radio')
			input.checked = input.value === String(now[input.name]);
		else {
			input.value = now[input.name];
			input.nextElementSibling.value = input.value + input.dataset.unit;
		}
	}
}

main.addEventListener('input', ({ target }) => {
	if (!(target.name in ParallaxLook.USUAL))
		return;
	const value = target.type === 'range' ? Number(target.value) : target.value;
	ParallaxLook.write({ [target.name]: value, ...(target.name === 'style' ? SHAPES[value] : {}) });
	draw();
});
main.querySelector('[data-reset]').addEventListener('click', () => {
	ParallaxLook.write(ParallaxLook.USUAL);
	draw();
});
// Changed from elsewhere: this page in another window
window.addEventListener('storage', draw);
draw();
