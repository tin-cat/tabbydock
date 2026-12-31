# Layouts and where they are kept

With a `storage`, the shell comes back as it was left: its tabs, each with its own history, its areas,
columns and sizes, in each of its [desktops](options.md#desktops). An arrangement can also be saved under a name and opened later, from the button in the
bar or from the palette: that of the desktop in front, which it takes the place of when it is opened. It can also be
opened in a new desktop, with the button beside its name or with Ctrl+Enter in the palette. A view that is open in another
desktop then moves to that one, since it is open only once. Without a storage, only a reload brings the tabs back.

[`examples/layouts`](../examples/layouts/public/shell.js) keeps them in the browser and gives a first
layout; run it with `npm run example:layouts`.

## In the browser

```js
import { browserStorage, createTabbydock } from 'tabbydock';

createTabbydock(element, { home: '/', storage: browserStorage('person-17') });
```

The name says whose layouts they are. Give the person's id, so that someone who signs in after another on
the same computer does not find the other's tabs. In JSON, `"storage": "person-17"` does the same.

## On your server

A storage is an object with these functions. Each may give a value or a promise. Since it is functions, it cannot be
written in the JSON of the [built file](getting-started.md#with-no-build-step): the shell is then made by a script of
yours that calls `createTabbydock`, as the example below does.

| | |
|---|---|
| `key` | Whose layouts they are, as above |
| `readLast()` | The shell as it was last left; null with none |
| `writeLast(saved)` | Called a moment after each change, and once more as the shell goes |
| `list()` | The names of the saved layouts |
| `read(name)` | One of them |
| `write(name, saved)` | Saves one, over any of the same name |
| `remove(name)` | Deletes one |

[`examples/server`](../examples/server/public/shell.js) has one over `fetch`:

```js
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
```

On the server, [the same example](../examples/server/server.mjs) answers it. What yours has to do:

- Take whose layouts they are from the session. An address can be written by anyone.
- Ask for the token you ask of any form, for every change.
- Limit the size of a layout and how many a person may have. A layout takes a few kB; browsers refuse to
  send more than 64 kB as a page goes.
- Keep the JSON as it comes. What is in it is the library's, and may gain parts. It is checked each time it
  is read, so an old or broken one does no harm.

When a function fails, the shell goes on, tells the person if they asked for something, and calls the
[`error`](options.md#functions) listeners.

## A first layout of your own

Give one from `readLast()` when there is none. Only what matters has to be there:

```js
const kept = browserStorage('person-17');
const storage = {
	...kept,
	readLast: () => kept.readLast() ?? {
		version: 1,
		tabs: [
			{ id: 'orders', title: 'Orders', history: ['/orders'], position: 0 },
			{ id: 'activity', title: 'Activity', history: ['/activity'], position: 0, single: '/activity' },
		],
		layout: {
			main: { columns: [{ id: 1, tabs: ['orders'], shown: 'orders', size: 1 }] },
			sides: [{ side: 'bottom', columns: [{ id: 2, tabs: ['activity'], shown: 'activity', size: 1 }], size: 240 }],
			mainPane: 1,
			focusedPane: 1,
		},
	},
};
```

| | |
|---|---|
| `tabs` | Each with an `id` of small letters and digits, its `title`, the addresses it has been to (`history`) and which it shows (`position`). For a view, `single` is its address |
| `layout.main` | The main area, by its `columns`. Each has its `size` against its neighbours', and is one of these: a strip, with the ids of its `tabs` and which is `shown`, with `folded: true` for one that is folded; or divided again, with `rows`, each of which may be a strip or have `columns`, and so on |
| `layout.sides` | The areas around it, as many as you like at each side, the outermost first: the first runs along its whole edge of the shell, and each of the others stops at those before it. Each has its `side` (`left`, `top`, `right` or `bottom`), its `columns`, and its `size` in pixels: its width or its height. With `edge: true`, what opens later stays inside it |
| `layout.sizes` | The size an area opened later is given, by its side: `{ right: 330 }` |
| `layout.mainPane`, `layout.focusedPane` | The ids of the strip the address bar follows and of the one worked in |

For several desktops, give `desktops` in place of `layout`. Each has a number of its own as `id`, its `name` (empty for "Desktop 2", by its place),
the id of its [`color`](options.md#the-colours-of-desktops) if it has one, and its `layout`, and `current` is the one in front. A tab is in one of them:

```js
desktops: { current: 1, list: [{ id: 1, name: 'Orders', layout: orders }, { id: 2, name: '', layout: activity }] }
```

The shell writes itself this way. What it writes under a name is one arrangement, with a `layout`.

## Several browser tabs

A browser tab opened while another has the shell starts with only the page of its own address. The
other's tabs are not copied to it. Each remembers its own through a reload; the last one changed is what comes back
another day.
