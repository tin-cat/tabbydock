/**
 * A page of the documentation seen by itself, in no shell, offers to be read in the documentation's shell: the link
 * leads to the shell with this page, at this place, in its tab.
 */
const script = document.currentScript;
if (window.parent === window) {
	const alone = document.querySelector('.alone');
	const open = alone.querySelector('[data-open]');
	const follow = () => {
		open.href = new URL(script.dataset.shell, window.location.href).pathname + '#' + window.location.pathname + window.location.hash;
	};
	follow();
	window.addEventListener('hashchange', follow);
	alone.hidden = false;
}
