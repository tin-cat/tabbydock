/**
 * The film at the top plays by itself, silent and without its controls, unless the person has asked for less motion:
 * then it waits, with its controls, to be started. Without this script it has its controls too.
 */
const film = document.querySelector('.film video');
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
	film.controls = false;
	void film.play();
}
