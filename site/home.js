/**
 * The film at the top: the one of the theme the page is shown in. It plays by itself, silent and without its controls,
 * unless the person has asked for less motion: then it waits, with its controls, to be started. Without this script it
 * is the film of the system's theme, with its controls.
 */
const film = document.querySelector('.shot video');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
film.controls = still;

const play = theme => {
	film.src = `assets/film-${theme}.webm`;
	if (!still)
		void film.play();
};

play(document.documentElement.dataset.theme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
// site/theme.js says so when the theme changes
document.addEventListener('site-theme', event => {
	if (!film.src.endsWith(`film-${event.detail}.webm`))
		play(event.detail);
});
