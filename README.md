<p align="center">
  <img src="assets/logo.svg" alt="Tabbydock" width="140">
</p>

# Tabbydock

A desktop-like shell for web applications: tabs that dock.

Tabbydock turns a server-rendered web application into one window that works like a desktop
program. Each tab shows an ordinary page of the application in its own frame, so the application
stays server-rendered and is [adapted](docs/getting-started.md#what-you-change-in-your-application) to live in tabs.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-dark.png">
  <img src="assets/screenshot-light.png" alt="The showcase: a menu on the left, two plants side by side, the list of the day's tasks on the right and live readings below">
</picture>

## What it gives an application

- **Areas**, a main one and others at its left, right, top and bottom, with **tabs** in each and
  **columns** and **rows** inside them.
- Every part **folds**, a row to its tabs and a column to their icons, and gives its room to the others.
- Tabs that are **moved** by dragging, from their own menu or by keyboard: along a strip, to another
  strip, onto a screen to join it or divide it, into the gap between two, to an edge of the
  shell for a row or a column along the whole of it, or out into a browser window of their own. A
  page is never loaded again because its tab moved within the shell.
- **Layouts that are remembered**, and arrangements saved under a name and opened later, in the
  browser or on your server.
- **Several desktops** in one shell, each with its own arrangement, its own colour and its pages still loaded, and tabs taken from one
  to another.
- **Tabs that ask for attention**, with a mark or a number, which the desktop they are in shows too.
- **A command palette** with the open tabs, every screen, your own search and commands, and the commands
  of whatever the active tab shows.
- **Keyboard shortcuts** for all of it, in a list one key brings up, and names and announcements for
  screen readers.
- **Back and forward per tab**, and links opened as tabs of the shell.
- **Unsaved work** that is asked about before it is lost, and **tabs that sleep** when out of sight.
- A plain layout on **narrow screens**, light and dark, and every word in your own languages.

It is plain TypeScript and CSS with no runtime dependencies. Its look comes from CSS variables, with a
skin for [Tabler](https://tabler.io).

| Compressed | |
|---|---|
| The shell's script | 32.5 kB |
| The shell's styles | 4.8 kB |
| The script for your pages | 1.9 kB |
| The Tabler skin | 0.5 kB |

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

Version 0.1, the first, in beta (`0.1.0-beta.1`). It does all of the above and is tested in Chromium, Firefox and WebKit. Its functions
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
