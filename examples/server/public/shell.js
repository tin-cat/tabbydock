import { createTabbydock } from '/assets/tabbydock.js';

const { person, token } = document.body.dataset;

/** The layouts, kept by the server for whoever is signed in. Every change carries the session's token */
async function ask(path, method = 'GET', value = undefined) {
	const response = await fetch('/layouts/' + path, {
		method,
		headers: { 'X-Token': token, 'Content-Type': 'application/json' },
		body: value && JSON.stringify(value),
		// The last one is sent as the shell goes: the browser is to finish it
		keepalive: method === 'PUT',
		// When the session has ended the login page answers, which is no layout
		redirect: 'error',
	});
	if (!response.ok)
		throw new Error('The layouts answered ' + response.status);
	return response.json();
}

const named = name => 'named/' + encodeURIComponent(name);
const storage = {
	key: person,
	readLast: () => ask('last'),
	writeLast: saved => ask('last', 'PUT', saved),
	list: () => ask(''),
	read: name => ask(named(name)),
	write: (name, saved) => ask(named(name), 'PUT', saved),
	remove: name => ask(named(name), 'DELETE'),
};

createTabbydock(document.getElementById('shell'), { home: '/', name: 'Shelf', storage });
