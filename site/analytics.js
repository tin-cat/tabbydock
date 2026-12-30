/**
 * Counts the visits in the project's own Matomo, and only on the published site ({{host}}): a copy of the site at any
 * other address, such as a preview or a test, counts nothing and asks that server for nothing.
 */
(() => {
	if (location.hostname !== '{{host}}')
		return;
	const matomo = 'https://garfield.tin.cat/';
	const queue = window._paq = window._paq || [];
	queue.push(['trackPageView'], ['enableLinkTracking'], ['setTrackerUrl', matomo + 'matomo.php'], ['setSiteId', '31']);
	const script = document.createElement('script');
	script.async = true;
	script.src = matomo + 'matomo.js';
	document.head.append(script);
})();
