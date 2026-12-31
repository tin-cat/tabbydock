# What a page can say

Your pages work in a tab as they are. With a small script (2.2 kB compressed), a page can also tell the shell
its icon, that it has unsaved work or needs attention, what can be done in it, and what it shows and has changed. In a page that is in no shell the script
does nothing, so put it in all of them, in the `<head>`:

```html
<script src="/assets/tabbydock.page.global.js"></script>
```

Most pages need only marks in their HTML. [`examples/page`](../examples/page/server.mjs) uses all of them; run
it with `npm run example:page`.

## Title and icon

A tab has the title of its page, and follows it when it changes. For an icon, by
[the name your application gives it](options.md#icons):

```html
<meta name="tabbydock-icon" content="package">
```

A page that is not loaded says nothing: while a tab [sleeps](#sleep), or waits to be loaded again
[in another language](options.md#the-pages-in-the-tabs), it keeps the title and the icon it had, until it is shown.

## Unsaved work

```html
<form method="post" data-tabbydock-unsaved>
```

Once something in the form changes, the tab shows a dot, never sleeps, and asks before it is closed, until
the form is sent or reset. A form that comes back with an error has unsaved work from the start:

```html
<form method="post" data-tabbydock-unsaved="now">
```

For work a script does, or an editor that saves by itself:

```js
TabbydockPage.setUnsaved(true);
```

While there is unsaved work the browser also asks before leaving the page, in a tab or out of one.

## Asking to be looked at

When something in the page waits for the person, its tab can say so with a mark, or with how many things there are:

```html
<meta name="tabbydock-attention" content="3">
```

With nothing in `content`, it is a mark alone; with 0, none. A script may change the `content` later, or say it itself:

```js
TabbydockPage.setAttention(messages.length);
TabbydockPage.setAttention(true);
```

The mark is on the tab and on the name of its [desktop](options.md#desktops), and somebody with a screen reader is told if the tab
is out of sight. It is there until the page says it is over, with 0 or `false`, or gives its place to another page. Being seen does not end it, since
only the page knows whether what waited is done. If for yours to be seen is enough:

```js
TabbydockPage.on('shown', () => TabbydockPage.setAttention(false));
```

A page that is [asleep](#sleep) keeps its mark, but cannot ask for anything new. For news that arrive at any time, let
[your application ask](options.md#tabs-that-need-attention), or make the page a view, which never sleeps.

## Commands

A button or a link becomes a command of the palette while its tab is the one worked in. Choosing it there
presses it:

```html
<button data-tabbydock-command="Archive the order" data-tabbydock-icon="archive" data-tabbydock-keywords="close finish">Archive</button>
```

With no value, the command has the text of the button. Buttons that are disabled are not offered, and those
added, removed or changed later are noticed. For commands with no button:

```js
TabbydockPage.setCommands([{ title: 'Make it lighter', keywords: 'pale', run: () => lighten() }]);
```

`setCommands` replaces what was given before; the marked buttons are always offered.

## Opening tabs

Links open tabs [by themselves](options.md#links-that-say-where-they-open). From a script:

```js
TabbydockPage.open('/orders/1042', { area: 'right', background: true });
```

Both options may be left out. In a page that is in no shell, it opens a tab of the browser.

## Saying that the shell's options are stale

The shell was made with a menu, words and more that your server worked out. When a page is made after one of them
has changed, it says which version of them it was made with:

```html
<meta name="tabbydock-refresh" content="9a20">
```

A shell that has another version asks your application for its options again, and takes them with no tab loaded
again. With nothing in `content`, it asks whatever its version. The shell reads this mark itself, so it works in a
page without the script too. A page that changes such a thing without being loaded again says it from its script:

```js
TabbydockPage.refreshShell();
```

The page hands nothing over: where the shell asks, and what it does with the answer, is in
[the options](options.md#options-that-change-while-the-shell-is-open). For a change of person, signing out
included, use [`tabbydock-top`](server.md#4-the-sign-in-page): that one loads the whole window.

## Saying what has changed

With several pages open, one changes what another shows: an order is marked as sent in one tab while the list of
orders is open in the next. Two marks keep them in step, and no page asks the server anything to find out.

Each page says what it shows, by names your application makes up. A name is any text with no space in it, and a
page has as many as it needs:

```html
<meta name="tabbydock-shows" content="orders order:1042">
```

The page that follows a change says what was changed. In an application that answers a form with a redirect, that
is the page the redirect leads to, and it says it once: keep the names where you keep the message for the next page.

```html
<meta name="tabbydock-changed" content="orders order:1042">
```

The shell then loads again the other tabs that show one of those names: those on screen now, at the same address and
scrolled to the same place, and the others when they are next shown. The names must be the very same: `order:1042`
is not `orders`. What happens to each tab:

| The tab | What the shell does |
|---|---|
| Shows none of the names | Nothing |
| Is the one that said it | Nothing: its page was made after the change |
| Shows one, with nothing to lose | Loads it again |
| Has unsaved work, something typed in it, or is the answer to a form | Leaves it, and marks its name as out of date until its next page |
| Has no script | Leaves it and marks it, since it could not say whether it has unsaved work |
| Was still loading when the change came | Loads it again once it is there, since it may have been made before |
| Listens for it (below) | Tells it, and loads nothing |

A page the shell has loaded again for this is not heard if it says `tabbydock-changed` itself, so two pages cannot
keep each other loading. The shell reads both marks itself, and they work in a page without the script, which is
then marked and never loaded. The other windows of the person, a tab in a window of its own included, are told too.

A page that changes something without being loaded again, with a `fetch`, says it from its script:

```js
TabbydockPage.changed('orders', 'order:1042');
```

And a page that would rather bring itself up to date than be loaded again listens. While it does, the shell tells
it and leaves it alone:

```js
const stop = TabbydockPage.on('changed', names => {
	// The names of its own `tabbydock-shows` that have changed
	drawAgain();
});
```

The shell can be told from its own script as well, with [`dock.changed()`](options.md#functions), for a change
that comes from elsewhere: a message from your server, a timer. At most fifty names are read from a mark, each a
hundred characters at most. [`examples/changed`](../examples/changed/server.mjs) is a small application that does all
of this; run it with `npm run example:changed`.

This is for what the people of one browser change. To learn what someone else changed, on another computer, your
application needs its own way of hearing it from the server; when it does, it tells the shell with `dock.changed()`.

## Knowing when it is on screen

```js
const stop = TabbydockPage.on('hidden', () => video.pause());
TabbydockPage.on('shown', () => refresh());
```

`TabbydockPage.isOnScreen()` says it at any moment, and `TabbydockPage.isInShell()` whether there is a
shell at all. A tab behind another keeps running: pause there what costs.

## Sleep

A tab out of sight for a while ([half an hour](options.md#options), if you do not say) is put to sleep: its page is unloaded, and loaded
again when the tab is shown, at the same address and scrolled to the same place. These never sleep:

- A page with unsaved work, or where something has been typed or changed.
- A page without this script, since it could not say that it has unsaved work.
- The answer to a form, which cannot be asked for again.
- A view (`single`).

What a page shows only through its script (an open panel, a filter not in the address) is not there when it
wakes. Keep such things in the address.

## With a build step

```js
import { changed, isInShell, isOnScreen, on, open, refreshShell, setAttention, setCommands, setUnsaved } from 'tabbydock/page';
```

Include it once, and as early as you can: until it runs, the shell takes the page for one without the
script.

## The messages

The script and the shell talk with `postMessage`. You do not need this to use them; it is here for whoever
reads the traffic. Every message is an object with `tabbydock` set to the kind of sender (`page` or
`shell`) and a `type`:

| From a page | Carries |
|---|---|
| `hello` | Nothing: the page has the script |
| `about` | `title`, `icon` |
| `unsaved` | `isUnsaved` |
| `attention` | `attention`: `true`, `false` or a number |
| `commands` | `commands`: a list of `id`, `title`, `icon`, `keywords` |
| `open` | `address`, `area`, `background` |
| `refresh` | Nothing: the shell's options are stale |
| `changed` | `names`: what has changed |
| `shows` | `names`: what the page shows. `isOwn`: whether it listens for changes |

| From the shell | Carries |
|---|---|
| `welcome` | `isShown`. The answer to `hello` |
| `shown`, `hidden` | Nothing |
| `run` | `command`: the `id` of one the page offered |
| `changed` | `names`: what has changed, of what the page shows. Only to a page that listens |

A page's messages also carry `page`, a name made by each document as it loads. [Security](security.md) says
what is checked. Use the script: the messages may change in any version.
