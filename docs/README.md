# Tabbydock's documentation

Tabbydock turns a server-rendered web application into one window that works like a desktop program.
The shell has areas (a main one, and others at its four sides), columns and rows inside an area, and tabs in each. A tab shows an
ordinary page of the application in a frame of its own:

- The application stays server-rendered. Forms, redirects and sessions work in a tab
  as on any page. [What you change](getting-started.md#what-you-change-in-your-application) is its menu, which becomes the shell's, and what assumed there was one page.
- Two tabs cannot get in each other's way, and a page that breaks does not break the shell.
- A frame is never moved in the document, since the browser would load it again. A tab can go
  anywhere in the shell, and what was typed in it stays.

## Where to start

| | |
|---|---|
| [Getting started](getting-started.md) | The shell in your application, step by step |
| [The server's part](server.md) | What your server does, explained step by step, with the files to copy for Symfony, Laravel, plain PHP, Django, Rails, Express, ASP.NET Core and Spring Boot |
| [Options and functions](options.md) | Everything `createTabbydock` takes and gives, desktops, tabs that need attention |
| [What a page can say](pages.md) | Its icon, its unsaved work, that it needs attention, its commands, opening tabs |
| [Layouts and where they are kept](layouts.md) | In the browser or on your server, and a first layout of your own |
| [Shortcuts](shortcuts.md) | Every key, and how to change them |
| [Theming](theming.md) | The variables, light and dark, the Tabler skin |
| [Security](security.md) | What to look for when you put it in an application, and what the library checks |
| [Examples](../examples/README.md) | Small ones for one thing each, and one with everything |
| [Building with an AI assistant](ai.md) | Point it at the repository: `llms.txt` has what it needs |

## The contract with your application

What the library asks of you:

| | Needed? | Where |
|---|---|---|
| Answer a document with the shell and a frame with the page | Yes | [Server](server.md) |
| `frame-src` and `frame-ancestors` limited to your own site | Yes | [Server](server.md#2-the-headers) |
| The address of the first tab | Yes | [`home`](options.md#options) |
| A small script in your pages | Recommended | [Pages](pages.md) |
| The menu, more screens and commands, a search | If you want them | [Options](options.md) |
| Where layouts are kept | If they are to be kept | [Layouts](layouts.md) |
| The shell's words in your languages | If not only English | [`texts`](options.md#texts) |
| The names of what a page shows, and of what a form has changed | If one tab changes what another shows | [Pages](pages.md#saying-what-has-changed) |
| An address that answers the options again, and their version in your pages | If the menu, the language or the permissions change while the shell is open | [Options](options.md#options-that-change-while-the-shell-is-open) |

## What it is made of

| | |
|---|---|
| Written in | TypeScript and CSS, with no dependencies |
| Licence | MIT |
| The package | An ES module with its types, and a built file for a site with no build step |
| Tabbydock's script | 34.7 kB compressed |
| Tabbydock's styles | 4.9 kB compressed |
| The script for your pages | 2.2 kB compressed |
| The skin for Tabler | 0.5 kB compressed |
| Browsers | Chrome and Edge 123, Firefox 147, Safari 26.2, or later |
| Version | 0.1. Until 1.0 the functions and options may change between versions |

The source is in [the repository](https://github.com/tin-cat/tabbydock), for whoever wants to read it.

## Limits to know

| | |
|---|---|
| Browsers | Chrome and Edge 123, Firefox 147, Safari 26.2, or later |
| HTTPS | Needed everywhere but on `localhost`. Without it browsers do not say what a request is for, and your pages are shown without the shell |
| Memory | Each tab that is awake is a whole page. Tabs out of sight [go to sleep](pages.md#sleep) |
| A tab moved to a browser window of its own | Its page loads again, because browsers cannot hand a frame from one window to another. The shell asks first when the tab has unsaved work |
| The browser's own keys | Ctrl+T, Ctrl+W and the like cannot be taken by a page. The shell has [others](shortcuts.md) |
| Before 1.0 | The functions and options may change between versions. The [changelog](../CHANGELOG.md) says what did |

## Built with AI

Tabbydock has been built with extensive use of AI, under human and cat guidance.
