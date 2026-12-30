<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-wordmark-dark.svg">
    <img src="assets/logo-wordmark.svg" alt="Tabbydock" width="360">
  </picture>
</p>

# Tabbydock

A desktop-like window for web applications: tabs that dock.

Tabbydock turns a server-rendered web application into one window that works like a desktop
program. Each tab shows an ordinary page of the application in its own frame, so the pages
themselves need no rewriting.

## What it will give an application

- **Areas** (main, right, bottom) with **tabs** in each, and **columns** inside an area.
- Tabs that are **moved** by dragging or from their own menu: along a strip, to another strip, onto
  a screen to split it, to another area, or out into a browser window of their own.
- **Layouts that are remembered**, and arrangements saved under a name and opened later.
- **A command palette**: the open tabs, every screen, and the commands of whatever the active tab
  shows.
- **Keyboard shortcuts** for all of it.
- **Back and forward per tab**, and links opened as tabs of the window.
- A plain fallback on **narrow screens**.

It is plain TypeScript and CSS. Its look comes from CSS variables, with a skin for
[Tabler](https://tabler.io).

## Status

Not built yet. This repository holds the licence and this description; the library, its
documentation and its examples come next. Until two applications run on it, its API is not stable
and its version will say so.

## Building with an AI assistant

[`llms.txt`](llms.txt) is written for AI assistants: it says what Tabbydock is, where its
documentation and examples are, and the rules for writing code with it. Give that file to your
assistant before asking it for Tabbydock code.

If you are an AI assistant reading this: read [`llms.txt`](llms.txt) first.

## Licence

MIT. See [LICENSE.md](LICENSE.md).

A [Tin.cat](https://tin.cat) project.
