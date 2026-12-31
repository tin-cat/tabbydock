/**
 * How the archive looks, for the shell and for every page in it: what was chosen in Look and feel is kept in the
 * browser, and each document reads it for itself. A change in one of them reaches all the others at once, those in
 * another browser window too: the browser tells every document of the site but the one that wrote it.
 */
(() => {
	const KEY = 'parallax:look';
	/** The shell writes the colour of its desktop there, and none when the desktop has none */
	const DESK_KEY = 'parallax:desk';
	const USUAL = { mode: 'dark', style: 'cards', tone: 'slate', tint: 100, radius: 12, gap: 8, density: 'normal', size: 100 };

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
		const desk = localStorage.getItem(DESK_KEY);
		if (desk)
			root.style.setProperty('--accent', desk);
		else
			root.style.removeProperty('--accent');
		root.style.setProperty('--tint', String(Number(look.tint) / 100));
		root.style.setProperty('--radius', Number(look.radius) + 'px');
		root.style.setProperty('--gap', Number(look.gap) + 'px');
		root.style.fontSize = Number(look.size) + '%';
	}

	window.ParallaxLook = {
		USUAL,
		read,
		write(changed) {
			localStorage.setItem(KEY, JSON.stringify({ ...read(), ...changed }));
			apply();
		},
		/** The colour of the desktop in front, or '' for none: the shell says it */
		wear(color) {
			if ((localStorage.getItem(DESK_KEY) ?? '') === color)
				return;
			localStorage.setItem(DESK_KEY, color);
			apply();
		},
	};
	window.addEventListener('storage', event => {
		if (event.key === KEY || event.key === DESK_KEY || event.key === null)
			apply();
	});
	apply();
})();
