/** The player has nothing to show. While play is pressed: snow, and NO SIGNAL as an old video recorder wrote it */
const play = document.querySelector('.play input');
const snow = document.querySelector('.snow');
const signal = document.querySelector('.signal');

/* The words, a dot of the canvas for each of the letters' own: five across and seven down */

const LETTERS = {
	N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
	O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
	S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
	I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
	G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
	A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
	L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
};
const words = signal.getContext('2d');
words.fillStyle = '#5eff6a';
[...'NO SIGNAL'].forEach((letter, place) => LETTERS[letter]?.forEach((row, y) => [...row].forEach((dot, x) => {
	if (dot === '1')
		words.fillRect(place * 6 + x, y, 1, 1);
})));

/* The snow: every dot a grey of its own each time, and a paler band that rolls down */

const picture = snow.getContext('2d');
const frame = picture.createImageData(snow.width, snow.height);
const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
let drawn = 0;

function draw(now) {
	if (!play.checked)
		return;
	// Twenty-four a second is plenty
	if (now - drawn >= 40) {
		drawn = now;
		const band = Math.floor(now / 22) % (snow.height * 2);
		for (let dot = 0; dot < frame.data.length; dot += 4) {
			const y = Math.floor(dot / 4 / snow.width);
			const grey = Math.random() * 190 + (Math.abs(y - band) < 5 ? 65 : 0);
			frame.data[dot] = frame.data[dot + 1] = frame.data[dot + 2] = grey;
			frame.data[dot + 3] = 255;
		}
		picture.putImageData(frame, 0, 0);
	}
	// Whoever asked for less movement gets the snow, still
	if (!isStill)
		requestAnimationFrame(draw);
}

play.addEventListener('change', () => {
	drawn = 0;
	requestAnimationFrame(draw);
});
