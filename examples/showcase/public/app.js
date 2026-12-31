/**
 * What every page of the archive does. How it looks is in look.js. That a page is loaded again when another tab has
 * changed what it shows is not here: the marks `tabbydock-shows` and `tabbydock-changed` of each page say it, and the
 * shell does the rest.
 */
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
