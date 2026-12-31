/** What every page of the archive does: wears the colour of the desktop in front, and tells the others what it changed */
const DESK_KEY = 'parallax:desk';
const archive = new BroadcastChannel('parallax');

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

document.addEventListener('DOMContentLoaded', () => {
	if (document.querySelector('[data-changed]')) {
		archive.postMessage({ changed: true });
		// Said once: back here, or loaded again, it is not news
		history.replaceState(history.state, '', location.pathname);
	}
});

/** The page's content as it is now on the server, in place: it stays scrolled where it is */
async function refresh() {
	const fresh = new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html');
	document.querySelector('main').replaceChildren(...document.importNode(fresh.querySelector('main'), true).childNodes);
}
archive.addEventListener('message', ({ data }) => {
	if (data.changed && document.querySelector('main[data-live]'))
		void refresh();
});

/** The timeline goes along: the wheel of a mouse, which goes down, moves it too */
document.addEventListener('wheel', event => {
	const along = event.target.closest('.along');
	if (along && !event.deltaX && !event.ctrlKey)
		along.scrollLeft += event.deltaY;
}, { passive: true });
