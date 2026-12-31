/**
 * A page that hears what has changed and draws itself again. With a listener, the shell does not load the page again:
 * it tells it the names, and the rest is the page's.
 */
const said = document.querySelector('[role=status]');
let times = 0;

TabbydockPage.on('changed', async names => {
	// The names are those of the page's `tabbydock-shows` mark that have changed
	const counts = await (await fetch('/board.json')).json();
	document.querySelectorAll('[data-count]').forEach((place, index) => {
		place.textContent = counts[index];
	});
	times += 1;
	said.textContent = `Drawn again ${times === 1 ? 'once' : times + ' times'} with nothing loaded, the last time for: ${names.join(', ')}.`;
});
