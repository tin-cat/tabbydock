/** Tabler's theme: attributes of the document, kept in the browser and followed by the shell and by every page in it */
(() => {
	const apply = () => {
		const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
		document.documentElement.dataset.bsTheme = localStorage.getItem('workshop:theme') ?? (isDark ? 'dark' : 'light');
		document.documentElement.dataset.bsThemePrimary = localStorage.getItem('workshop:primary') ?? 'blue';
	};
	window.addEventListener('storage', apply);
	document.addEventListener('click', event => {
		const chosen = event.target.closest('[data-set]');
		if (!chosen)
			return;
		localStorage.setItem('workshop:' + chosen.dataset.set, chosen.dataset.value);
		apply();
	});
	apply();
})();
