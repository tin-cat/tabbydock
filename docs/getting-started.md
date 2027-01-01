# Getting started

Tabbydock adds one page to your application, called **the shell**. The shell is the frame around everything, with
the menu and the tabs. Each tab then loads one of your pages, the way a tab of the browser would.

## How it works

![First your back end sends the shell. Then the shell asks for the same address for its tab, and your back end sends the page as it does today.](images/how-it-works.svg)

Every address of your application now has two answers, and the browser says which one it wants in a header it
sends with every request:

| The browser is | It sends | Your back end answers with |
|---|---|---|
| Loading a whole page: someone typed the address, followed a bookmark or reloaded | `Sec-Fetch-Dest: document` | The shell, the same for every address |
| Filling a tab of the shell | `Sec-Fetch-Dest: iframe` | Your page, as it is today |

What you write for it is two things, and the steps below go through each.

### The shell

One HTML page that loads Tabbydock and says what the shell has, such as its menu:

```html
<link rel="stylesheet" href="/assets/tabbydock.css">
<script src="/assets/tabbydock.global.js" defer></script>

<div data-tabbydock>
  <script type="application/json">{
    "home": "/",
    "menu": [{ "items": [
      { "title": "Orders", "address": "/orders" },
      { "title": "Clients", "address": "/clients" }
    ] }]
  }</script>
</div>
```

### One rule in your back end

It goes in one place, before your pages are answered. Here it is in JavaScript, and there are
[files to copy](server.md) for eight frameworks:

```js
const asked = request.headers['sec-fetch-dest'];

if (request.method === 'GET' && asked === 'document')
  send(theShell);    // the same for every address
else
  send(thePage);     // as you always did
```

A small script in your pages is optional. With it a page gives its tab an icon, says that it has unsaved work, or
offers commands.

Four steps put it in your application, and the last one is optional.
[`examples/smallest/server.mjs`](../examples/smallest/server.mjs) is all of them in one file; run it with
`npm run example:smallest`.

## 1. Install it

```sh
npm install tabbydock
```

| If you | Then |
|---|---|
| Have a build step of your own | Import it from your scripts, as in [step 2](#with-a-build-step) |
| Have none | Copy `tabbydock.global.js`, `tabbydock.css` and `tabbydock.page.global.js` from `node_modules/tabbydock/dist/` to where your site keeps its assets |

## 2. Write the shell

The shell is one HTML page. It loads Tabbydock and says what the shell has: its first page, its name and its menu.

### With no build step

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>My application</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script src="/assets/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock>
	<script type="application/json">{
		"home": "/",
		"name": "My application",
		"storage": "person-17",
		"menu": [
			{ "items": [{ "title": "Home", "address": "/" }, { "title": "Orders", "address": "/orders" }] }
		]
	}</script>
</div>
</html>
```

| | |
|---|---|
| `home` | The address a new tab opens |
| `name` | Your application's name, for the browser's title |
| `storage` | Whose tabs and layouts are remembered in this browser: give the person's id |
| `menu` | The menu at the left, in sections. [Every option](options.md) has the rest |
| `shell.css` | A file of yours with one rule, `body { margin: 0 }`: the shell fills the screen |

The options are written as data, which a content security policy with no inline scripts allows.
When your back end writes them, escape `<` as `\u003c`, as in any JSON inside a page, or write them as
[the value of the attribute](options.md), which your templates escape by themselves.

Options that are functions, such as commands, need a script of yours. `Tabbydock.dock` is the object
that was made, and [`update()`](options.md#functions) adds to it:

```js
Tabbydock.dock.update({ commands: [{ title: 'New order', run: () => Tabbydock.dock.open('/orders/new') }] });
```

The menu, the words and the other options your server writes can change later, when a person adds something, changes
their language or is given a permission. The shell then
[takes new ones](options.md#options-that-change-while-the-shell-is-open) with no page loaded again.

### With a build step

```js
import { browserStorage, createTabbydock } from 'tabbydock';
import 'tabbydock/tabbydock.css';

const dock = createTabbydock(document.querySelector('#shell'), {
	home: '/',
	name: 'My application',
	storage: browserStorage('person-17'),
	menu: [{ items: [{ title: 'Home', address: '/' }, { title: 'Orders', address: '/orders' }] }],
});
```

## 3. Send the shell from your back end

Add one rule, in one place, before your pages are answered. It applies to a GET request, once you know the
person may see the page:

```
if Sec-Fetch-Dest is "document":
    answer with the shell          (the page of step 2)
else:
    answer with your page          (as you always do)
```

Send two headers with both answers:

```
Vary: Sec-Fetch-Dest
Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'
```

| Header | Why |
|---|---|
| `Vary` | One address has two answers: whatever keeps a copy of them must keep them apart |
| `Content-Security-Policy` | Only your own site can frame your pages |

There are files to copy for [Symfony](frameworks/symfony.md), [Laravel](frameworks/laravel.md),
[plain PHP](frameworks/php.md), [Django](frameworks/django.md), [Rails](frameworks/rails.md),
[Express](frameworks/express.md), [ASP.NET Core](frameworks/aspnet-core.md) and
[Spring Boot](frameworks/spring-boot.md). [The server's part](server.md) explains each line, and how to check that
it works.

## 4. Add the script to your pages

This step is optional, and recommended. Put it in the `<head>` of every page:

```html
<script src="/assets/tabbydock.page.global.js"></script>
```

It is 2.2 kB, and does nothing in a page that is in no shell.

| With it | |
|---|---|
| A tab with unsaved work | Asks before it closes |
| A tab out of sight for a while | Sleeps, and comes back where it was |
| A page | Gives its tab an icon, asks for attention, offers commands: [what a page can say](pages.md) |

## What you change in your application

An application made to show one page at a time has to be adapted to live in tabs. Your pages keep their content,
and how much work the rest is depends on the application. These are the three changes to count on.

### 1. The menu moves to the shell

![Today every page draws the header and the menu. With Tabbydock the shell draws the menu once, and a page is left with its own content.](images/menu-moves.svg)

The header, the side menu and the footer that every page draws today belong to the shell now.

- Take them out of your base template: a page is left with its own content.
- Put the menu in the shell's [options](options.md#the-menu).

For most applications this is one template, and it is the largest part of the work.

### 2. The sign-in page stays outside

![The sign-in page is shown by itself in the browser, outside the shell.](images/sign-in.svg)

When a session ends, the next page a tab asks for is the sign-in page. It must take the whole browser window.
Mark it, and any other page that must never be in a tab, [with one line](server.md#4-the-sign-in-page):

```html
<meta name="tabbydock-top">
```

### 3. Several pages are open at once

![Three pages of the application open side by side in the shell, each in a frame of its own.](images/several-pages.svg)

A page used to have the browser to itself. Now it is one of several, each in a frame. Look again at whatever
assumed otherwise:

| If your application | Then |
|---|---|
| Sends `X-Frame-Options: DENY` | Every tab is blank: [change it](server.md#2-the-headers) to `SAMEORIGIN` |
| Uses `window.top`, or links with `target="_top"` | They now reach the shell |
| Keeps one thing for "the page in front", such as a draft in `localStorage` or a lock on a record | Two tabs may now want it at the same time |
| Opens a dialog or an overlay over the whole page | It covers only its tab |
| Shows in one page what is changed in another, such as a list and its records | The list stays as it was while the record is changed beside it: [say what each page shows, and what a form has changed](pages.md#saying-what-has-changed), and the shell loads again the tabs that show it |

### What stays as it is

Your routes, controllers and templates, your forms and their tokens, redirects, sessions and permissions, and
whatever your back end is written in.

## What changes for the people who use it

| | |
|---|---|
| **Links** | A plain click loads in the same tab. Ctrl click (Cmd on a Mac), the middle button and `target="_blank"` open a new tab of the shell. A link out of the application opens a tab of the browser. A click your page handles itself, with `preventDefault()`, is left to it |
| **The menu** | A screen that is open is shown in its tab. One that is not opens in the tab of the screen chosen before it, while nothing has been done there, so looking through the menu does not leave a row of tabs. That tab's name is in italics until something is done in it, and from then it is kept. Ctrl click (Cmd on a Mac) and the middle button always open a tab of their own. [`reuseTabs: false`](options.md#the-menu) gives every screen its own tab |
| **Back and forward** | Each tab has its own, and moving one moves no other. They never send a form again. The browser's own back button undoes the last move made in the shell, in whichever tab it was |
| **Reloading** | Brings back every tab. With `storage`, so does coming back another day |
| **The address bar** | Shows the address of the tab in front of the main area, so it can be copied |

## Next

| | |
|---|---|
| [Security](security.md#what-to-look-for-in-your-application) | What to look for before going live: who may see a page, who may frame it, and what one page can do to another |
| [Links that say where they open](options.md#links-that-say-where-they-open) | Give a link a place of its own: beside, below, in a new tab |
| [The example with everything](../examples/README.md) | Run it, and take from it |
| [Every option](options.md) | The menu, commands, search, desktops, your languages |
