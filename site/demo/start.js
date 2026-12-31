/**
 * Starts the demo. Its pages are answered by a service worker, since the site has no server: this installs it and
 * loads the address again, which the worker then answers. It runs where the site's files answered instead: at the
 * demo's first address, and at any other of its addresses, which the site has no file for.
 */
const demo = new URL('.', document.currentScript.src);

async function start() {
	const starting = document.querySelector('[data-starting]');
	starting.hidden = false;
	document.querySelector('[data-missing]')?.remove();
	try {
		await navigator.serviceWorker.register(new URL('worker.js', demo), { scope: demo.pathname });
		await navigator.serviceWorker.ready;
		window.location.reload();
	}
	catch (error) {
		// The browser's own reason, for whoever looks: the page can only say what the usual ones are
		console.error(error);
		starting.textContent = starting.dataset.failed;
	}
}

if (window.location.pathname.startsWith(demo.pathname))
	void start();
