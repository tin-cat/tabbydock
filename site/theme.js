/**
 * The site in light or in dark: as the system says until the person chooses with a switch (any element with
 * `data-theme-switch`), and as chosen from then on, remembered in this browser. Every page of the site loads this in its
 * head, before it is drawn, so none shows in the other one first. A stylesheet reads the choice from `data-theme` on <html>.
 */
(() => {
	const KEY = 'tabbydock-site-theme';
	const root = document.documentElement;
	const system = matchMedia('(prefers-color-scheme: dark)');

	// A browser that refuses storage cannot remember a choice: the site follows the system and shows no switch
	let store;
	try {
		store = localStorage;
	} catch {
		return;
	}

	const chosen = () => {
		const value = store.getItem(KEY);
		return value === 'light' || value === 'dark' ? value : null;
	};
	const shown = () => root.dataset.theme ?? (system.matches ? 'dark' : 'light');

	const show = () => {
		const theme = chosen();
		if (theme)
			root.dataset.theme = theme;
		else
			delete root.dataset.theme;
		document.dispatchEvent(new CustomEvent('site-theme', { detail: shown() }));
	};

	show();
	system.addEventListener('change', show);
	// The other pages of the site that are open, and the ones in frames, change with this one
	addEventListener('storage', event => {
		if (event.key === KEY || event.key === null)
			show();
	});
	document.addEventListener('click', event => {
		if (!(event.target instanceof Element) || !event.target.closest('[data-theme-switch]'))
			return;
		store.setItem(KEY, shown() === 'dark' ? 'light' : 'dark');
		show();
	});
	document.addEventListener('DOMContentLoaded', () => {
		for (const each of document.querySelectorAll('[data-theme-switch]'))
			each.hidden = false;
	});
})();
