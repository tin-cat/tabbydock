# Options and functions

`createTabbydock(element, options)` makes the shell inside `element` and gives back an object, called
`dock` here. With the [built file](getting-started.md#with-no-build-step), the options are the JSON in
the element marked `data-tabbydock` and the object is `Tabbydock.dock`.

## Options

Set once:

| Option | What it is |
|---|---|
| `home` | The address a new tab opens. Required |
| `scope` | The path your application's pages are under, `/` when not given. An address out of it opens in a tab of the browser |
| `storage` | Where layouts are kept: see [layouts](layouts.md). In JSON, a name: whose layouts these are, kept in the browser. Not kept when not given |
| `addressBar` | `hash` on [a site of files](#a-site-of-files), where no server gives the shell at every address. `path` when not given |

These can also be changed while the shell is open, with `dock.update()`:

| Option | What it is |
|---|---|
| `name` | Your application's name, shown after the tab's in the browser's title |
| `menu` | The menu of the rail, a list of [sections](#the-menu). With none there is no rail |
| `screens` | [Screens](#the-menu) the palette finds besides those of the menu |
| `commands` | [Commands](#commands) of your application |
| `search` | [Your own search](#search), in the palette |
| `texts` | [The shell's words](#texts) |
| `shortcuts` | [Other keys](shortcuts.md#changing-them) for the shell's actions |
| `desktopColors` | [The colours](#the-colours-of-desktops) a desktop can be given |
| `icons` | [How icons are drawn](#icons) from their names |
| `sleepAfter` | Seconds out of sight after which a tab [sleeps](pages.md#sleep). 1800 when not given, 0 for never |
| `narrowBelow` | The width, in pixels, under which the shell is laid out for a [narrow screen](#narrow-screens). 720 when not given |

### The menu

```js
menu: [
	{ items: [{ title: 'Orders', address: '/orders', icon: 'package', badge: 4 }] },
	{ title: 'Tools', items: [{ title: 'Activity', address: '/activity', area: 'bottom', single: true, keywords: 'log events' }] },
]
```

A section has `items`, and a `title` if you want one. Each item is a screen:

| | |
|---|---|
| `title`, `address` | Required |
| `icon` | The name of an [icon](#icons). Without one, the first letter of the title |
| `badge` | A few characters beside the name, such as a count |
| `keywords` | Other words the palette finds it by |
| `area` | Where it opens: `main` (as when not given), `left`, `top`, `right` or `bottom` |
| `single` | `true` for a **view**: a page meant to stay open at the side |

A view is open only once: choosing it again shows the one there is. It never sleeps, and a plain link
in it that leads to another path opens a tab in the main area, so the view stays.

Choosing a screen that is already open in a tab of the [desktop](#desktops) in front shows that tab. With Ctrl (Cmd) or the middle button it
opens another one, behind.

### Commands

What your application can do, offered in the palette:

```js
commands: [{ title: 'New order', icon: 'plus', keywords: 'create add', shortcut: 'Own+N', run: () => dock.open('/orders/new') }]
```

Only `title` and `run` are required. How to write a `shortcut` is in [shortcuts](shortcuts.md#how-they-are-written).
Commands of the page in front come from [the page itself](pages.md#commands).

### Search

What the palette asks your application as the person types. Either the address of a page that answers in
JSON, to which what was typed is added:

```js
search: '/search.json?q='
```

```json
[{ "title": "Order 1042", "detail": "Waiting for payment", "icon": "package", "address": "/orders/1042" }]
```

or a function, given the text and an `AbortSignal` that says when the answer is no longer wanted:

```js
search: async (query, signal) => (await fetch('/search.json?q=' + encodeURIComponent(query), { signal })).json()
```

Each result has a `title`, and an `address` or, from a function, something to `run()`. `detail`, `icon`
and `area` are optional.

### Icons

The names of icons are yours. `icons` says how they are drawn:

| | |
|---|---|
| `{ sprite: '/icons.svg' }` | From an SVG file whose symbols have those names as ids |
| `{ classes: 'ti ti-' }` | With an icon font: the name is put at the end |
| `name => element` | By a function that gives an element, or null |

### Texts

Every word the shell shows or says to a screen reader is in `texts`, so it can be in your reader's
language. Those not given are in English. The whole list, with what each is for, is in
[`src/texts.ts`](https://github.com/tin-cat/tabbydock/blob/main/src/texts.ts) and in the type `Texts`; the
English ones are exported as `ENGLISH`. The showcase has them all
[in Spanish](../examples/showcase/public/spanish.js).

```js
texts: { search: 'Buscar', closeUnsaved: '¿Cerrar {tab}?', actions: { newTab: 'Pestaña nueva' } }
```

### A site of files

On a site with no server of its own, such as one of static files, an address has one answer. Make the shell one page,
your pages others, and say `addressBar: 'hash'`: the address of the tab in front is then kept after the `#` of the
shell's address, as in `/docs/#/docs/pages/start.html`. Keep the shell's own page out of the `scope`.

## Functions

| | |
|---|---|
| `open(address, options)` | Opens a tab. Gives its id, or null for an address a tab may not show: another site's, or one out of `scope` |
| `close(tab)` | Closes a tab, asking first when it has unsaved work. A promise of whether it was closed |
| `run(action)` | Does something the shell's keys and menus do, by [its name](shortcuts.md): `dock.run('palette')` |
| `setBadge(tab, text)` | A few characters beside a tab's name, null for none |
| `setAttention(tab, attention)` | Marks a tab as [needing attention](#tabs-that-need-attention): `true`, or how many things wait there; `false` or 0 when it is over |
| `showDesktop(id)` | Shows another [desktop](#desktops) |
| `announce(text)` | Says something to a screen reader |
| `update(options)` | Changes options; those not named stay |
| `saveLayout(name)`, `openLayout(name, options)` | Saves the arrangement, or opens a saved one. Promises. `openLayout` gives false when there is none of that name, or a tab with unsaved work was kept open. With `newDesktop: true` in the options, it opens in a [desktop](#desktops) of its own and closes nothing |
| `on('change', listener)` | Calls it, with the state, when a tab is opened, closed, moved, shown or renamed. Gives back what stops it |
| `on('error', listener)` | Calls it when layouts could not be read or kept, or a search failed |
| `destroy()` | Takes the shell out of its element |

`open` takes:

| | |
|---|---|
| `area` | `main`, `left`, `top`, `right` or `bottom` |
| `split` | `left` or `right`: in a new column, beside the one last worked in. `top` or `bottom`: in a new row, above or below the page last worked in |
| `background` | Behind the tab shown |
| `single` | As a view, open only once |
| `title`, `icon` | What it is called until its page says |

`dock.state` is what is open now:

| | |
|---|---|
| `tabs` | Those of every desktop, each with `id`, `title`, `address`, `desktop` (the id of the one it is in), `area`, `isShown`, `isAsleep`, `isUnsaved` and `attention` |
| `desktops` | Each with `id`, `name`, the id of its `color` (null with none), `isCurrent` and `attention`, what its tabs ask for together |
| `mainTab` | The tab the menu and the address bar follow |
| `focusedTab` | The one the keys act on |
| `isNarrow` | Whether it is laid out for a narrow screen |

## Parts of the shell you fill

| | Where | From a script |
|---|---|---|
| `data-tabbydock-brand` | Over the menu | `dock.brand` |
| `data-tabbydock-foot` | Under the menu | `dock.foot` |
| `data-tabbydock-status` | In the bar at the bottom, at the right | `dock.status` |

Put elements with these attributes inside the shell's element, and they are moved to their place. While the
menu is folded to its icons, the foot is hidden, and so is what the brand has in an element of the class
`tabbydock-rail-title`: leave a small logo out of it.

## Areas and edges

An area at a side is there while it has a tab. A tab dragged to the very edge of the shell gets an area of its own
that runs along the whole edge, outside the others: a row above or below, a column at the left or right. Do it again
and there is another, so an edge may have several, each with its size. What a link, the menu or a script opens at a
side goes to the innermost area there, and an area it has to make stays inside those taken to an edge by hand.

A tab let go near a side of a page divides its place in two: in columns at the left and right, in rows at the top and
bottom, and as many times as you like, one within another. One let go in the gap between two areas, columns or rows opens right there. While it is dragged, a line shows
the edge or the gap it would open at.

The main area stays when its last tab goes, with a button in its strip that closes it: the area next to it is then the main one.

## Folding

Every column and row has an arrow at the end of its strip that folds it. A row folds to its tabs, up or down. A
column folds to its side: its tabs are left as icons, one under another, each with its [mark](#tabs-that-need-attention)
if it has one, and a tab with no icon by its first letter. What is around takes the room. When every part of an area is folded, the area is. The
main one folds too, and the area next to it takes its place.

A tab that is chosen, or a page that opens there, opens it again. One part is always open, and that one has no arrow. The pages that
are folded stay loaded, until they [sleep](pages.md#sleep).

## Desktops

A shell can have several desktops: arrangements of tabs side by side, one of them on the screen. The others stay as
they are, their pages loaded, until their tabs [sleep](pages.md#sleep). At the start of the bar there is a "+" that makes
another and, once there are several, their names. Until it is given a name, a desktop is called "Desktop 1",
"Desktop 2" and so on, by its place among them. Rename it to nothing and it is called so again.

- [Keys](shortcuts.md#the-shells-keys) go to the next, to the previous, and back to the last one you were in.
- Choosing a name shows that desktop. Pressing on the one in front, or the right button on any, gives its menu: rename, colour, close.
- A tab goes to another one by dropping it on the name, or on the "+" for a new one, and from its own menu.
- The palette finds the tabs of all of them. A [saved layout](layouts.md) can be opened in a new one.
- A name has a dot when a tab there has unsaved work, and a mark when one [needs attention](#tabs-that-need-attention).
- Closing one asks first, and closes its tabs. They can be opened again one by one, as any closed tab.

### The colours of desktops

A desktop can be given a colour, from its menu. Its name in the bar has a dot of it and, while it is in front, it is the
[accent](theming.md#the-variables) of the shell. There are eight to choose from. To offer others:

```js
desktopColors: [
	{ id: 'sales', name: 'Sales', color: 'light-dark(#0a7f5a, #5fd3ab)', text: 'light-dark(#fff, #10231c)' },
	{ id: 'stock', name: 'Stock', color: '#b35300' },
]
```

`color` is any colour of CSS, and `text` what is written on it, as on the usual accent when not given. The `id`, of small
letters, digits and hyphens, is what is kept with the desktop, so `color` can change later. With an empty list there
are none to choose.

Your pages take no colour from the shell. For them to follow, listen to `change` and tell them the `color` of the desktop
that `isCurrent`: the showcase does ([`shell.js`](../examples/showcase/public/shell.js)). A desktop that is alone wears none.

### Where pages open

The menu opens a page in the desktop in front, even if another has it. A view (`single`) is open once in all of
them: choosing it goes to the desktop where it is.

## Tabs that need attention

A tab can ask to be looked at, with a mark or with how many things wait in it. The name of its desktop then has the
mark too, with the sum when there are several, and `nextAttention` goes from one such tab to the next. Usually
[the page asks](pages.md#asking-to-be-looked-at). Your application can ask for any tab, one that is asleep too:

```js
const [tab] = dock.state.tabs.filter(each => each.address === '/orders/1042');
dock.setAttention(tab.id, 3);
```

What your application asks for a tab counts for more than what its page does, until it is `false` again. It is for
what somebody has to do or see. For a number that is only good to know there is `setBadge`, which is quieter and is not
passed on to the desktop.

## Links that say where they open

In your pages, with no script:

```html
<a href="/orders/1042" data-tabbydock-split="right">Beside this one</a>
<a href="/activity" data-tabbydock-area="bottom">Below</a>
```

`data-tabbydock-area` takes `main`, `left`, `top`, `right` or `bottom`; `data-tabbydock-split` takes `left`, `right`,
`top` or `bottom`.
[`examples/layouts`](../examples/layouts/server.mjs) uses them.

## Narrow screens

Under `narrowBelow` pixels, there is one page at a time, with every tab of the desktop in one strip over it. The menu
opens over the page, and nothing is dragged. The desktops, once there are several, are in a menu of the bar, and nothing is folded.
The arrangement is not lost: widen the shell and it is as it was.

## Tabs in windows of their own

A tab can go to a browser window of its own, for a second monitor, from its menu or with
[a key](shortcuts.md). The windows know of each other: the palette finds a tab in whichever it is, and a
view open in one is shown there and not opened twice. "Bring back" returns its tabs to the main window, and
so does closing it.
