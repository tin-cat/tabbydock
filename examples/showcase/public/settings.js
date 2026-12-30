/** Look and feel: each choice is written where the shell and its pages read it, and takes effect as it is made */
const SHELL_KEY = 'garden:window';
const main = document.querySelector('main');

function shellChoices() {
	try {
		return { language: 'en', sleep: '1800', ...JSON.parse(localStorage.getItem(SHELL_KEY)) };
	}
	catch {
		return { language: 'en', sleep: '1800' };
	}
}

function draw() {
	const now = { ...GardenLook.read(), ...shellChoices() };
	for (const input of main.querySelectorAll('input[name]')) {
		if (input.type === 'radio')
			input.checked = input.value === String(now[input.name]);
		else {
			input.value = now[input.name];
			input.nextElementSibling.value = input.value + input.dataset.unit;
		}
	}
}

main.addEventListener('input', ({ target }) => {
	if (target.name in GardenLook.USUAL)
		GardenLook.write({ [target.name]: target.type === 'range' ? Number(target.value) : target.value });
	else if (target.name)
		localStorage.setItem(SHELL_KEY, JSON.stringify({ ...shellChoices(), [target.name]: target.value }));
	draw();
});
main.querySelector('[data-reset]').addEventListener('click', () => {
	GardenLook.write(GardenLook.USUAL);
	draw();
});
// Changed from elsewhere: the command that turns the lights off
window.addEventListener('storage', draw);
draw();

/* The tabs that are open, as the shell tells it */

const list = main.querySelector('[data-open-tabs]');
const channel = new BroadcastChannel('garden');
channel.addEventListener('message', ({ data }) => {
	if (!data.state)
		return;
	const places = { left: 'Left area', top: 'Top area', main: 'Main area', right: 'Right area', bottom: 'Bottom area' };
	const { desktops } = data.state;
	const desktopOf = tab => desktops.length > 1 ? desktops.find(each => each.id === tab.desktop).name + ', ' : '';
	list.replaceChildren(...data.state.tabs.map(tab => {
		const row = document.createElement('li');
		const name = Object.assign(document.createElement('span'), { textContent: tab.title });
		const state = Object.assign(document.createElement('span'), {
			className: 'quiet', textContent: desktopOf(tab) + places[tab.area] + ', ' + (tab.isUnsaved ? 'unsaved work' : tab.isAsleep ? 'asleep' : tab.isShown ? 'on screen' : 'awake'),
		});
		row.append(name, state);
		return row;
	}));
});
channel.postMessage({ ask: 'state' });
