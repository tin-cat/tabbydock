/**
 * How the garden looks, for the shell and for every page in it: what was chosen in Look and feel is kept in the
 * browser, and each document reads it for itself. A change in one of them reaches all the others at once, those in
 * another browser window too: the browser tells every document of the site but the one that wrote it.
 */
(() => {
	const KEY = 'garden:look';
	const USUAL = { mode: 'light', style: 'glasshouse', accent: 'kingfisher', tone: 'accent', tint: 100, radius: 12, gap: 8, density: 'normal', size: 100 };

	function read() {
		try {
			return { ...USUAL, ...JSON.parse(localStorage.getItem(KEY)) };
		}
		catch {
			return USUAL;
		}
	}

	function apply() {
		const look = read();
		const root = document.documentElement;
		for (const name of ['mode', 'style', 'tone', 'density'])
			root.dataset[name] = look[name];
		// The colour of the desktop in front, if it has one, before the one chosen for all
		root.dataset.accent = look.desktop ?? look.accent;
		root.style.setProperty('--tint', String(Number(look.tint) / 100));
		root.style.setProperty('--radius', Number(look.radius) + 'px');
		root.style.setProperty('--gap', Number(look.gap) + 'px');
		root.style.fontSize = Number(look.size) + '%';
	}

	window.GardenLook = {
		USUAL,
		read,
		write(changed) {
			localStorage.setItem(KEY, JSON.stringify({ ...read(), ...changed }));
			apply();
		},
	};
	window.addEventListener('storage', event => {
		if (event.key === KEY || event.key === null)
			apply();
	});
	apply();
})();
