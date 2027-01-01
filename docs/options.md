# Options and functions

`createTabbydock(element, options)` makes the shell inside `element` and gives back an object, called
`dock` here. With the [built file](getting-started.md#with-no-build-step), the options are the JSON in
the element marked `data-tabbydock` and the object is `Tabbydock.dock`.

The JSON can also be the value of the attribute itself, which a template escapes as it does any attribute:

```html
<div data-tabbydock="{&quot;home&quot;:&quot;/office&quot;,&quot;scope&quot;:&quot;/office&quot;}"></div>
```

JSON has no functions, so what needs one (a `storage` [on your server](layouts.md#on-your-server), a command, icons
drawn by a function) needs a script of yours that calls `createTabbydock`, or `dock.update()` after the built file.

## Options

Set once:

| Option | What it is |
|---|---|
| `home` | The address a new tab opens. Required |
| `scope` | The path your application's pages are under, `/` when not given. An address out of it opens in a tab of the browser |
| `storage` | Where layouts are kept: see [layouts](layouts.md). In JSON, a name: whose layouts these are, kept in the browser. Not kept when not given |
| `addressBar` | `hash` on [a site of files](#a-site-of-files), where no server gives the shell at every address. `path` when not given |
| `refresh` | Where the options below are [asked for again](#options-that-change-while-the-shell-is-open) when they are stale: an address that answers them in JSON, or a function |

These can also be changed while the shell is open, with `dock.update()` or by a [`refresh`](#options-that-change-while-the-shell-is-open):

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
| `reuseTabs` | `false` for a tab of its own for each screen chosen in the menu or the palette. When not given, a screen opens in [the tab of the one before](#the-menu), while nothing has been done there |
| `narrowBelow` | The width, in pixels, under which the shell is laid out for a [narrow screen](#narrow-screens). 720 when not given |
| `version` | Which [version of these options](#options-that-change-while-the-shell-is-open) this is: any text of yours that is another when they would be |
| `pagesVersion` | What the open pages were made with, such as the language. When it becomes another, [the pages are loaded again](#the-pages-in-the-tabs) |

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

A screen that is not open takes the place of the one chosen before it, in the same tab, while nothing has been done
in that tab. Whoever looks through the menu for something is not left with a tab for each screen they glanced at.
Back, in that tab, returns to the screen that was there. The tab is kept, and the next screen gets a tab of its own,
from the moment something is pressed, typed or chosen in its page, a link is followed or a form is sent in it, its
page says it has unsaved work, or the person steps back in it. Until then its name is in italics. Only a tab opened
by choosing a screen is ever taken this way: never one opened with Ctrl, from a link, with `dock.open()`, or that was
there when the shell started, and never a view. With `reuseTabs: false` every screen chosen opens a tab of its own.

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

The shell gives an icon its size and nothing else. A symbol of a sprite is drawn as it says itself, by stroke or by
fill: write `currentColor` there for it to have the colour of the text around it, as
[the showcase's](../examples/showcase/public/icons.svg) do with `fill="none" stroke="currentColor"` on each symbol.

### Texts

Every word the shell shows or says to a screen reader is in `texts`, so it can be in your reader's
language. Those not given are in English. The whole list, with what each is for, is the type `Texts`, in
`dist/types/texts.d.ts` of the package; the English ones are exported as `ENGLISH`, with the same names. The showcase
has them all [in Spanish](../examples/showcase/public/spanish.js).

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
| `update(options)` | Changes [options](#options-that-change-while-the-shell-is-open) you have at hand; those not named stay |
| `changed(names)` | Says that something your application keeps [has changed](pages.md#saying-what-has-changed), as a list of names: the tabs that show it are loaded again, or marked as out of date. For a change no page says, such as one your server tells of. It refuses a list that is not names |
| `refresh()` | Asks your application for its options again, with the `refresh` it was given, and takes them. A promise, which fails when they could not be had |
| `saveLayout(name)`, `openLayout(name, options)` | Saves the arrangement, or opens a saved one. Promises. `openLayout` gives false when there is none of that name, or a tab with unsaved work was kept open. With `newDesktop: true` in the options, it opens in a [desktop](#desktops) of its own and closes nothing |
| `on('change', listener)` | Calls it, with the state, when a tab is opened, closed, moved, shown or renamed. Gives back what stops it |
| `on('changed', listener)` | Calls it, with the names, each time a page, `changed()` or another window of the person says that something has changed |
| `on('error', listener)` | Calls it when layouts could not be read or kept, a search failed, or fresh options could not be had or [had something the shell does not take](#options-that-change-while-the-shell-is-open) |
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
| `tabs` | Those of every desktop, each with `id`, `title`, `address`, `desktop` (the id of the one it is in), `area`, `isShown`, `isAsleep`, `isUnsaved`, `isStale` (it shows something that [has changed since](pages.md#saying-what-has-changed), and was not loaded again), `isReusable` (the next screen chosen in the menu [opens in it](#the-menu)) and `attention` |
| `desktops` | Each with `id`, `name`, the id of its `color` (null with none), `isCurrent` and `attention`, what its tabs ask for together |
| `mainTab` | The tab the menu and the address bar follow |
| `focusedTab` | The one the keys act on |
| `isNarrow` | Whether it is laid out for a narrow screen |

## Options that change while the shell is open

The shell is made once, with the menu, the words and the rest that your server worked out for that person. Then
something they came from changes: a new section of the menu, another language, other permissions. The shell takes
new options without being loaded again, and every tab stays as it is.

**When your own script knows**, it hands them over:

```js
dock.update({ menu: newMenu, texts: newTexts });
```

**When a page knows**, which is the usual case in a server-rendered application, the page says so and the shell asks
your application. Tell the shell where to ask, and which version of the options it was made with:

```json
{ "home": "/office", "refresh": "/office/shell.json", "version": "4f1c" }
```

and put the version in every page, in the `<head>` of your layout:

```html
<meta name="tabbydock-refresh" content="4f1c">
```

The version is any text that is another when the options would be: a hash of the menu, the language and the
permissions, a counter, a date. It is worked out for every page, so a hash of the whole costs each page the making of
the menu: nothing in a small application, and in a larger one a counter kept with what the menu depends on
[is cheaper](frameworks/symfony.md#a-cheaper-version).

When a page arrives in a tab with a version that is not the shell's, the shell asks `refresh` and takes the answer,
which is the options that can change and their new `version`:

```json
{ "version": "9a20", "menu": [{ "items": [{ "title": "Orders", "address": "/office/orders" }] }], "texts": { "search": "Buscar" } }
```

Your server keeps nothing to do this: it works out the version of the moment for each page, as it does the menu. It
covers a change somebody else made too, such as an administrator taking a permission away, at the next page that
person asks for.

Other ways to say it:

| | |
|---|---|
| `<meta name="tabbydock-refresh">` | With nothing in `content`: ask now, whatever the version. For the one page that follows a change, in an application with no versions |
| `TabbydockPage.refreshShell()` | The same from [the page's script](pages.md#saying-that-the-shells-options-are-stale), for a page that saves without being loaded again |
| `dock.refresh()` | The same from your own script in the shell |

`refresh` can be a function, for options JSON cannot hold: `refresh: async () => ({ commands: await commands() })`. It
is also where you change [what is yours in the shell's document](#your-own-parts-and-the-documents-language).

What happens:

- **What can change** is what `update()` takes, the second table [above](#options). `home`, `scope`, `storage`,
  `addressBar` and `refresh` itself are set once: named in an answer, they are left out and
  [`on('error')`](#functions) is told. When one of them has to change, it is another person or another
  application: load the window again, with [`tabbydock-top`](server.md#4-the-sign-in-page).
- **What is not named stays as it was**, as with `update()`: a `search` or `icons` given as a function when the shell was
  made is still there after an answer in JSON. What is named takes the place of the old one whole. So `texts` has all
  your words each time, since those not in it are in English again, and to take the menu away the answer says
  `"menu": []`.
- **What the shell does not know** is left out too, the rest is taken, and `on('error')` is told its name: it may be
  an option written wrong. To send something of your own in the same answer, take it out in a `refresh` that is a
  function, [as below](#your-own-parts-and-the-documents-language). `update()` is stricter: given an option that is set
  once or that it does not know, it throws and changes nothing.
- **A page hands nothing over.** It can only make the shell ask, and what the shell takes is what your address
  answers. [Security](security.md#what-a-page-can-make-the-shell-do) has more.
- **An answer that is not right** (an error, something that is no JSON, a menu that is not a menu) changes nothing:
  the shell stays as it was and `on('error')` is told. The next page with another version asks again.
- **Open tabs stay**, each at its page: one whose screen has left the menu, a [view](#the-menu) that is no longer one
  in the menu, a tab's own badge and [mark](#tabs-that-need-attention). What such a page answers the next time it is
  asked for is your server's business, as it always was. The menu's badges are those of the new menu.
- **The palette**, if it is open, stays open with what was typed, and finds the new screens. The keys stay where
  they were.
- **The other windows** of the person (a [tab in a window of its own](#tabs-in-windows-of-their-own), the shell in
  another tab of the browser) are told, and each asks for itself.
- **Asked many times at once**, the shell asks once, and once more after if it was asked meanwhile.

### Your own parts and the document's language

The [parts you fill](#parts-of-the-shell-you-fill) (the brand, the foot, the status) and the `lang` of the shell's own
document are yours: the shell never changes them, and after a change of language they stay in the old one. Change them
in a `refresh` that is a function. It asks your address, changes what is yours, and gives the shell the rest:

```js
const signOut = document.querySelector('#sign-out');

async function refresh() {
	const response = await fetch('/office/shell.json', { cache: 'no-store', redirect: 'error' });
	if (!response.ok)
		throw new Error('The options answered ' + response.status);
	const { own, ...fresh } = await response.json();
	document.documentElement.lang = own.lang;
	signOut.textContent = own.signOut;
	return fresh;
}

createTabbydock(element, { ...options, refresh });
```

```json
{ "version": "9a20", "texts": { "search": "Buscar" }, "own": { "lang": "es", "signOut": "Salir" } }
```

`own` is a name of this example, for whatever your address adds to the options. Take it out, as here, or the shell
tells `on('error')` of it. Whatever it depends on has to change the `version` too, or nobody asks.

- `options` is what the shell is made with, its `version` among it. The `version` of each answer is in `fresh`.
- An answer that cannot be had throws before anything is changed. One that the shell then refuses, such as a menu that
  is not a menu, leaves the shell as it was, but your parts are already changed.
- Each window of the person calls its own `refresh`, so your parts change in all of them.
- With `dock.update()`, change your parts beside it.
- It needs a script of yours that makes the shell. The `data-tabbydock` attribute holds JSON, which has no functions:
  with the built file, leave the attribute out and call `Tabbydock.createTabbydock`.

[`examples/server`](../examples/server/public/shell.js) does it, with its brand.

### The pages in the tabs

The shell's words change at once. The pages are yours, and stay in the language they were made in until they are
loaded again. For the shell to load them again, give it `pagesVersion`, at the start and in each answer: what the
pages were made with, such as the language.

```json
{ "version": "9a20", "pagesVersion": "es", "texts": { "search": "Buscar" } }
```

When an answer's is not the one the shell had, the pages nothing is lost with are loaded again, by the rules of
[sleep](pages.md#sleep): those on screen now, at the same address, and the others when they are next shown. A page
with unsaved work, one something was typed in, and the answer to a form stay as they are, and so does the page that
said the options were stale, which was made after the change.

The title of a tab is its page's. Until a page is loaded again its tab keeps the title it had, so after a change of
language the tabs you have not been to since are still in the old one, beside others in the new. Each changes when you
show it. That is not a fault: to have the titles at once, every page would have to be loaded at once.

Leave `pagesVersion` as it was and no page is loaded.

## Parts of the shell you fill

| | Where | From a script |
|---|---|---|
| `data-tabbydock-brand` | Over the menu | `dock.brand` |
| `data-tabbydock-foot` | Under the menu | `dock.foot` |
| `data-tabbydock-status` | In the bar at the bottom, at the right | `dock.status` |

Put elements with these attributes inside the shell's element, and they are moved to their place. While the
menu is folded to its icons, the foot is hidden, and so is what the brand has in an element of the class
`tabbydock-rail-title`: leave a small logo out of it.

These parts are in the shell's own document, not in a tab. A plain link there takes the whole browser window to its
address: the shell is loaded again, with that page in a tab. For a link that opens a tab and loads nothing else, say
where, as in [a page](#links-that-say-where-they-open), or give it `target="_blank"`:

```html
<a data-tabbydock-foot href="/office/account" data-tabbydock-area="main">Your account</a>
```

Ctrl (Cmd) and the middle button open a tab from there as they do anywhere.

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
that `isCurrent`: the showcase does ([`shell.js`](../examples/showcase/public/shell.js), and [`look.js`](../examples/showcase/public/look.js) in its pages). A desktop that is alone wears none.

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
