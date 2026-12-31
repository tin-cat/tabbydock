/**
 * What every page of the archive does: it wears the colour of the desktop in front. That a page is loaded again when
 * another tab has changed what it shows is not here: the marks `tabbydock-shows` and `tabbydock-changed` of each page
 * say it, and the shell does the rest.
 */
const DESK_KEY = 'parallax:desk';

/** The shell writes the colour of its desktop there, and none when the desktop has none */
function wear() {
	const color = localStorage.getItem(DESK_KEY);
	if (color)
		document.documentElement.style.setProperty('--accent', color);
	else
		document.documentElement.style.removeProperty('--accent');
}
wear();
window.addEventListener('storage', event => {
	if (event.key === DESK_KEY)
		wear();
});

// What a form changed is said once, by the page that follows it: back here, or loaded again, it is not news
document.addEventListener('DOMContentLoaded', () => {
	if (document.querySelector('meta[name=tabbydock-changed]').content)
		history.replaceState(history.state, '', location.pathname);
});

/** The timeline goes along: the wheel of a mouse, which goes down, moves it too */
document.addEventListener('wheel', event => {
	const along = event.target.closest('.along');
	if (along && !event.deltaX && !event.ctrlKey)
		along.scrollLeft += event.deltaY;
}, { passive: true });
