/**
 * What every page of the garden does. That a page is loaded again when another tab has changed what it shows is not
 * here: the marks `tabbydock-shows` and `tabbydock-changed` of each page say it, and the shell does the rest.
 */
const garden = new BroadcastChannel('garden');
/** Where a chore is ticked: beside this file, wherever the garden is on its site */
const round = new URL('round', document.currentScript.src);

// What a form changed is said once, by the page that follows it: back here, or loaded again, it is not news
if (document.querySelector('meta[name=tabbydock-changed]').content)
	history.replaceState(history.state, '', location.pathname);

/** The page's content as it is now on the server, in place: nothing is loaded again and it stays scrolled where it is */
async function refresh() {
	const answer = await fetch(location.href);
	const fresh = new DOMParser().parseFromString(await answer.text(), 'text/html');
	document.querySelector('main').replaceChildren(...document.importNode(fresh.querySelector('main'), true).childNodes);
	// What it asks for too: the shell hears that the mark is another
	const attention = page => page.querySelector('meta[name=tabbydock-attention]');
	attention(document).content = attention(fresh).content;
}

document.addEventListener('change', async event => {
	if (!event.target.matches('[data-chore]'))
		return;
	const { value, checked } = event.target;
	await fetch(round, { method: 'POST', body: new URLSearchParams({ chore: value, done: checked ? '1' : '0' }) });
	// Saved with no page loaded: the page says what changed, for the other tabs, and draws itself again
	TabbydockPage.changed('chores');
	await refresh();
	document.querySelector(`[data-chore][value="${CSS.escape(value)}"]`)?.focus();
});

document.addEventListener('click', event => {
	const asked = event.target.closest('[data-do]');
	if (asked)
		garden.postMessage({ do: asked.dataset.do });
});

/** The keys of a shortcut as this computer has them */
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
for (const element of document.querySelectorAll('[data-keys]'))
	element.textContent = element.dataset.keys.replace('Own', isMac ? 'Ctrl' : 'Alt').replace('ArrowRight', '→').replaceAll('+', ' + ');
