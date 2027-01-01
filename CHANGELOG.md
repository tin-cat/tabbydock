# Changelog

Until 1.0, a new minor version (0.2, 0.3) may change functions and options, and says so here.

## 0.1.0-beta.5

- **Changed:** a screen chosen in the menu or the palette opens in the tab of the screen chosen before it, while
  nothing has been done in that tab, and no longer in a tab of its own each time. Back, in that tab, returns to the
  screen that was there. The tab is kept once something is pressed, typed or chosen in its page, a link is followed
  or a form sent in it, it has unsaved work, or the person steps back in it. Until then its name is in italics and
  `isReusable` is true for it in `dock.state`. Ctrl click and the middle button open a tab of their own as before,
  and a screen already open is shown where it is. `reuseTabs: false` gives every screen a tab of its own, as it was.

## 0.1.0-beta.4

- Tabs know when another tab has changed what they show. A page says what it shows with
  `<meta name="tabbydock-shows" content="orders order:1042">`, by names the application makes up, and the page that
  follows a form says what was changed with `<meta name="tabbydock-changed">`. The shell loads again the tabs that
  show it: those on screen now, the others when they are next shown. A tab with unsaved work, with something typed in
  it, or that is the answer to a form is left alone and marked as out of date. `TabbydockPage.changed()` says it from
  a script, a page that listens with `TabbydockPage.on('changed')` brings itself up to date and is not loaded,
  `dock.changed()` and `dock.on('changed')` do the same from the shell, and each tab of `dock.state` has `isStale`.
  The other windows of the person are told. New text `stale`.
- **Changed:** the tab shown has no line under it. The one in the column worked in is told by its background, which
  takes a little of the accent (`--tabbydock-tab-surface-focused`). For the line, set `--tabbydock-tab-mark` to its
  thickness, which is now `0px` as it comes.
- New example, `changed`: the orders of a bakery. The showcase uses the same marks in place of a channel of its own.
- The Symfony recipe says what a form changed with a flash.
- When fresh options name something that is not taken, `on('error')` says which are set once and which are not options
  of the shell at all. It said of both that they cannot be changed while the shell is open. `dock.update()` says it the
  same way. What is taken and what is not has not changed.
- Documentation: options left out of a `refresh` answer stay, and those named are taken whole; what the shell does with
  one it does not know; how the application's own parts and the `lang` of the document follow a change of language, in a
  `refresh` that is a function; tabs keep their old titles until their pages are loaded again. The Symfony recipe has
  the whole entry point for AssetMapper with layouts on the server, and a cheaper version for a large menu.
- The server example changes its brand and the language of its document with the rest.
- The showcase, `npm run example` and the demo of the website, is another: an archive of science fiction films in
  three desktops, given as a first layout, in place of the botanic garden. Its Look and feel page changes the
  style, light or dark, the background, the corners and the sizes of the shell and its pages while they are open.

## 0.1.0-beta.3

- The shell takes a new menu, new words and the other options that can change while it is open, with no page loaded
  again, when a page says they are stale. A page says so with `<meta name="tabbydock-refresh">`, which can carry the
  version of the options it was made with, or with `TabbydockPage.refreshShell()`; the shell then asks the new option
  `refresh`, an address or a function. `dock.refresh()` does the same from a script. New options `version` and
  `pagesVersion`, the second for loading the open pages again when their language changes.
- `dock.update()` refuses options that are not what they must be, and those that are set once, before it changes
  anything.
- With the built file, the options can be the value of the `data-tabbydock` attribute, which a template escapes by
  itself.
- The palette stays open, with what was typed, when options change under it.
- Documentation: what a download does in a tab, links in the brand and the foot, how sprite icons are drawn, where
  the list of texts is in the package, the key kept in `sessionStorage`, pages marked `tabbydock-top` and the shell
  rule. The Symfony recipe writes the options with no `|raw`, explains its event and priority, and has AssetMapper
  and the menu and language cases. `llms.txt` and the documentation link only to files of the package.
- The icons of a font stand in the middle of their place, in line with the names beside them.
- An item of the menu has a tooltip only while the menu is folded to its icons, when its name is not in sight.
- The menu's items light up at once under the pointer.
- With the menu folded, a screen reader says the name of an item that has a count, and not the count alone.
- The line under the selected tab follows the corners of the tab when they are round.

## 0.1.0-beta.2

- The package's home page on npm is the website, https://tabbydock.tin.cat/.

## 0.1.0-beta.1

The first version, in beta: it is complete and tested, and is published to be tried before 0.1.0.

- A shell with a main area and others at its four sides, columns and rows in each, and tabs in each of those. Each tab shows
  an ordinary page of the application in a frame that is never loaded again when it moves.
- Tabs moved by dragging, from their menu, or by keyboard; lines that resize columns, rows and areas.
- Back and forward for each tab. Links with Ctrl or the middle button open tabs of the shell.
- A menu that folds to its icons, a command palette, and a list of every shortcut.
- Layouts that are remembered and saved under a name, in the browser or wherever the application says.
- Recipes for the server's part in Symfony, Laravel, plain PHP, Django, Rails, Express, ASP.NET Core and Spring Boot.
- Every column, row and area folds, to its tabs or to their icons.
- Several desktops in one shell, each with its own arrangement and, if you like, its own colour, and tabs moved from one to another.
- Tabs that ask to be looked at, with a mark or a number, which their desktop has too.
- Tabs that sleep when out of sight, and tabs moved to a browser window of their own.
- A script for the pages: icon, unsaved work, needing attention, commands, opening tabs.
- A layout for narrow screens, light and dark, a skin for Tabler, and all its words in the application's
  languages.
- For a site of files, with no server of its own: the address of the tab in front kept after the `#`.
