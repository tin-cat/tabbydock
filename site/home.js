/**
 * The film at the top plays by itself, silent and without its controls, unless the person has asked for less motion:
 * then it waits, with its controls, to be started. Without this script it has its controls too.
 */
const film = document.querySelector('.film video');
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
	film.controls = false;
	void film.play();
}

/**
 * A link to a page of the documentation leads to that page by itself, which is what can be read with no script. Here,
 * where there is one, it leads to the same page in the documentation's shell.
 */
for (const link of document.querySelectorAll('a[data-shell]'))
	link.href = link.dataset.shell;

/**
 * The button beside the command copies it. It is hidden in the page, and shown here, where it can do its work: only
 * where the browser lets a page write to the clipboard.
 */
const copy = document.querySelector('.install .copy');
if (navigator.clipboard) {
	const [command, icon, said] = [document.querySelector('.install code'), copy.querySelector('use'), document.querySelector('.install .said')];
	let back = 0;
	copy.hidden = false;
	copy.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(command.textContent);
		}
		catch {
			// Not allowed to: the command is selected, for the person to copy it themselves
			getSelection().selectAllChildren(command);
			said.textContent = 'Could not copy. The command is selected.';
			return;
		}
		copy.classList.add('is-done');
		icon.setAttribute('href', '#i-check');
		said.textContent = 'Copied';
		clearTimeout(back);
		// The tick is there for a moment, and the button is then as it was
		back = setTimeout(() => {
			copy.classList.remove('is-done');
			icon.setAttribute('href', '#i-copy');
			said.textContent = '';
		}, 2000);
	});
}
