<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-wordmark-dark.svg">
    <img src="assets/logo-wordmark.svg" alt="Tabbydock" width="360">
  </picture>
</p>

<h3 align="center">A desktop-like shell for web applications: tabs that dock.</h3>

<p align="center">
  <a href="https://tabbydock.tin.cat/"><b>Website</b></a>&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://tabbydock.tin.cat/demo/"><b>Demo</b></a>&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="docs/README.md"><b>Documentation</b></a>&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="docs/getting-started.md"><b>Getting started</b></a>&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://www.npmjs.com/package/tabbydock"><b>npm</b></a>
</p>

<p align="center">
  <img src="assets/readme/film.gif" alt="The showcase in use: tabs are dragged into columns and rows, the lines between them resize them, and the desktops change" width="100%">
</p>

Tabbydock turns a server-rendered web application into one window that works like a desktop
program. Each tab shows an ordinary page of the application in its own frame, so the application
stays server-rendered and is [adapted](docs/getting-started.md#what-you-change-in-your-application) to live in tabs.

```sh
npm install tabbydock
```

## What it gives an application

<table>
<tr>
<td width="33%" valign="top"><img src="assets/readme/split.png" alt="" width="100%"><br><b>Pages side by side</b><br>Put pages next to each other, in columns and rows, and drag the line between them to give one more room.</td>
<td width="33%" valign="top"><img src="assets/readme/find.png" alt="" width="100%"><br><b>Find anything</b><br>Press Ctrl K, type a few letters and press Enter: open tabs, every screen, your own search and commands.</td>
<td width="33%" valign="top"><img src="assets/readme/desks.png" alt="" width="100%"><br><b>Several desktops</b><br>One for each job, each with its arrangement and its colour, and its pages still loaded.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="assets/readme/call.png" alt="" width="100%"><br><b>Tabs that call you</b><br>A tab shows a mark or a number when something new waits in it, and so does its desktop.</td>
<td width="33%" valign="top"><img src="assets/readme/move.png" alt="" width="100%"><br><b>Tabs you can move</b><br>Drag a tab to where you want it, or send it to a window of its own on another monitor. Its page is not loaded again.</td>
<td width="33%" valign="top"><img src="assets/readme/keep.png" alt="" width="100%"><br><b>It remembers</b><br>Come back the next day and every tab is where you left it. Arrangements can be saved under a name.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="assets/readme/keys.png" alt="" width="100%"><br><b>The keyboard does it all</b><br>Everything has a key, one key shows the whole list, and a screen reader is told what happens.</td>
<td width="33%" valign="top"><img src="assets/readme/back.png" alt="" width="100%"><br><b>Back and forward, in each tab</b><br>Going back in one tab leaves the others where they are. Links open as tabs of the shell.</td>
<td width="33%" valign="top"><img src="assets/readme/safe.png" alt="" width="100%"><br><b>Work is not lost</b><br>Close a tab with a half-written form and it asks first. Tabs out of sight sleep, never one with unsaved work.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="assets/readme/phone.png" alt="" width="100%"><br><b>On a phone too</b><br>One page at a time, with the menu behind a button.</td>
<td width="33%" valign="top"><img src="assets/readme/look.png" alt="" width="100%"><br><b>It looks like your application</b><br>Your colours, font and corners, from CSS variables, in light and dark. A skin for Tabler is ready.</td>
<td width="33%" valign="top"><img src="assets/readme/lang.png" alt="" width="100%"><br><b>In your language</b><br>Every word of the shell can be translated.</td>
</tr>
</table>

Every part also **folds**, a row to its tabs and a column to their icons, and gives its room to the others.

It is plain TypeScript and CSS with no runtime dependencies, 32.5 kB compressed with its styles. Its look comes
from CSS variables, with a skin for [Tabler](https://tabler.io).

## See it

With Node 24 or later, in a copy of this repository:

```sh
npm install
npm run example
```

Then open <http://localhost:4300>: a botanic garden that does not exist, with everything Tabbydock has.
*Tour* goes through it, and *Look and feel* changes its style, colours and language while you look.
There are [smaller examples](examples/README.md), for one thing each.

## Use it

Your server answers each address with the shell when the browser loads a document, and with the page,
as today, when it loads a frame. The shell is one element:

```html
<link rel="stylesheet" href="/assets/tabbydock.css">
<script src="/assets/tabbydock.global.js" defer></script>
<div data-tabbydock>
	<script type="application/json">{ "home": "/", "name": "My application" }</script>
</div>
```

[Getting started](docs/getting-started.md) has the steps, and [the documentation](docs/README.md) the
rest: the server's part with recipes for eight frameworks, every option, layouts, shortcuts, theming, what a page can
say, and security.

## Status

Version 0.1, the first, in beta (`0.1.0-beta.2`). It does all of the above and is tested in Chromium, Firefox and WebKit. Its functions
and options are not promised to stay until two applications run on it: until 1.0, read the
[changelog](CHANGELOG.md) before updating.

Install it with `npm install tabbydock`. [Getting started](docs/getting-started.md#1-install-it) says what to do next.

## Browsers

Chrome and Edge 123, Firefox 147, Safari 26.2, or later. The shell follows each tab with the
browser's Navigation API, which older ones do not have.

## Running the tests

```sh
npx playwright install chromium firefox webkit
npm test
```

## The website

The home page, the documentation in a Tabbydock shell and the showcase to try are built from this repository as
files alone: `npm run site`, then <http://localhost:4340>. [`site/README.md`](site/README.md) says how.

## Building with an AI assistant

[`llms.txt`](llms.txt) is written for AI assistants: it says what Tabbydock is, where its
documentation and examples are, and the rules for writing code with it. Give that file to your
assistant before asking it for Tabbydock code.

[Building with an AI assistant](docs/ai.md) says how to point one here, what to ask it for and what to check.

If you are an AI assistant reading this: read [`llms.txt`](llms.txt) first.

## Built with AI

Tabbydock has been built with extensive use of AI, under human and cat guidance.

## Security

[`SECURITY.md`](SECURITY.md) says how to report a security problem. A pull request with the fix and its
explanation is the most welcome way.

## Licence

MIT. See [LICENSE.md](LICENSE.md).

A [Tin.cat](https://tin.cat) project.
