# Security

A shell changes a few things about an application that matter for its security. Pages that never met now share
one browser window, your pages may be framed where they could not before, and one address has two answers. Each
is safe when it is done as described here. The first part of this page lists what to look for in your
application, and the second what the library checks for you.

## What to look for in your application

### Decide who may see a page before reading the header

`Sec-Fetch-Dest` is sent by the browser. Anyone can send any value with another program, so it proves nothing about
who is asking.

- Decide who may see the address first, as you always did, and only then look at the header. A rule placed
  before the sign-in check gives the shell, with its menu and the person's name, to whoever asks.
  [The server's part](server.md#3-who-may-see-it-is-decided-first) has the order.
- The header lets no check be skipped. A request "for a frame" gets the same permissions, the same form
  tokens and the same limits as any other.
- Use no other signal. A parameter such as `?frame=1`, a cookie or the `Referer` can be forged, is
  copied with a link and confuses caches. With no header (an old browser, or a site without HTTPS) the answer is
  the page.

### One address has two answers, and caches must know

- Send `Vary: Sec-Fetch-Dest` with both answers. Without it a cache, a proxy or a CDN gives the shell to a tab,
  which shows a shell inside a shell, or the bare page to the browser.
- Keep what is personal out of shared caches. The shell carries the person's menu, and the pages their
  data, so send `Cache-Control: private` or `no-store`, as for any page of a signed-in person.
- A service worker or a cache of your own that keeps answers by address alone has the same problem.

### Your pages can now be framed

An application that sent `X-Frame-Options: DENY` now has to allow its own site. Mistakes are easy to make in
that change.

- Allow your own site and nobody else, with `frame-ancestors 'self'` or `X-Frame-Options: SAMEORIGIN`. Do not
  remove the header or set it to `*`: another site that can frame your pages can have people press their buttons
  unaware.
- Send it with every answer: the shell, the pages, the errors and the sign-in page. A page left out can be
  framed.
- Send `frame-src 'self'` with the shell, so that only your site is ever shown in it. A page that embeds
  something of its own (a map, a payment form) lists that origin in its own policy, by name.
- Fix redirects that go where an address says (`?next=https://...`). With `frame-src 'self'` the browser
  refuses to show another site in a tab. Without it, that site appears inside your shell, where people trust what
  they see.
- Signing in elsewhere (single sign-on) does not work inside a tab, since the other site refuses to be
  framed. Leave `frame-src` as it is and mark the page that starts it with
  [`tabbydock-top`](server.md#4-the-sign-in-page), so that it takes the whole browser window.

### What a page can make the shell do

A page speaks to the shell through [its marks and its script](pages.md), and each thing it can say is small: its
title and icon, that it has unsaved work, that it asks to be looked at, the names of its commands, an address to
open in a tab (of your site and inside the `scope`, or it goes to a tab of the browser), that the shell's
options are stale, and the names of what it shows and of what has changed.

- That last one carries nothing. The shell then asks the [`refresh`](options.md#options-that-change-while-the-shell-is-open)
  it was made with, which must be an address of your own site, and takes what that address answers: a page cannot
  give the shell a menu or a word. A message with more in it is read as one with nothing.
- Any tab can say it, so the address is asked for as often as pages say. Asked many times at once, the shell asks
  once and once more after. Check the session at that address as at any page, and answer only what that person
  may see: a menu lists screens.
- What it answers is checked before any of it is used. The menu's titles are shown as text, and its addresses open as
  any other: only pages of your site, inside the `scope`.
- [What has changed](pages.md#saying-what-has-changed) is said as names, which the shell only compares with the names
  other pages say they show. Any tab can then make the tabs that show a name load again, each at the address it
  already has: nothing is opened, and no address comes from the page. A tab with unsaved work, with something
  typed in it, or that is the answer to a form is never loaded again for it, and a page loaded again for it is not
  heard if it says the same, so pages cannot keep each other loading. A list with more than fifty names, or a name
  that is not one, is refused whole.
- `tabbydock-top` makes the shell go to the address of the page that carries it, which is a page of your site.

### A script in one page reaches them all

This is the most important part of this page. The pages are of one site, so a script running in one tab can read
and change the shell and every other tab, including what is on screen, what is being typed and the tokens of the
forms. Without a shell, a script injected into a page lived until the person left that page. In a shell it can
settle and stay for as long as the shell is open.

- Escape what you show, everywhere. A flaw of this kind in the least important page now affects all of
  them.
- Use a content security policy with no inline scripts, in the shell and in the pages. The library needs none,
  so the policy never has to be loosened for the shell.
- Scripts of other companies (statistics, a chat, a widget) had the reach of the page they were on. In a tab
  they reach everything that is open. Keep them out of the application unless you accept that.
- Content you do not write must not be a page of your site: an uploaded HTML or SVG file, the preview of an
  email, a report made from someone's text. Give it a site of its own, send it as a download, or show it in a frame
  with the `sandbox` attribute inside your page.
- Keep the [`scope`](options.md#options) narrow when the site has more than the application, such as a public
  part, another team's tool or a folder of uploads. Tabs then show only the application. Whatever else shares the
  site can still reach the shell, so `scope` is no protection against it.

### What the shell is told

- Options written as JSON have their `<` escaped (`\u003c`), so that a name with `</script>` in it cannot end
  the element.
- Icons drawn by a function of yours are built from the name with the DOM. Do not use `innerHTML` with a name
  that came from data.
- Your search is asked by anyone signed in, as they type. It answers only with what that person may see, and
  it needs a rate limit of its own, because its results name records.
- What the shell asks of your server by itself (a command that saves, a count) carries the form token like any
  form.

### Addresses are kept, and asked for again

The shell remembers the address and the title of each tab, and its steps back, in the browser and, if you say so,
on your server. It asks for those addresses again when a tab wakes, when the shell is loaded again and when a tab
goes to a window of its own.

- A GET must change nothing. An address that deletes, confirms or sends something when asked for will be asked
  for again, with nobody pressing anything.
- Put no secret in an address. A token in a query string, or a link that works once, ends in what is kept. Send it
  in a form.
- A page that must be seen once (a new password, a key that is shown one time) says `Cache-Control: no-store`
  and, if it cannot be asked for twice, is marked `tabbydock-top` so that it is never a tab.

### When the person changes

- Signing out in one tab leaves the others showing what they had loaded. Make
  the page reached after signing out a [`tabbydock-top`](server.md#4-the-sign-in-page) one, so the whole browser
  window goes there.
- Keep layouts under the person's id. A [`storage`](layouts.md#in-the-browser) with the same name for
  everybody gives the next person on that computer the tabs of the one before.
- What is kept in the browser stays after signing out: the addresses and titles of the tabs, under keys that
  start with `tabbydock:`. If a title may hold something private, such as a customer's name, take those keys out
  when the person signs out, or keep such things out of titles. On a computer that several people use, the next
  person could otherwise read those names.
- With layouts kept on your server there is still one such key, in `sessionStorage`:
  `tabbydock:<scope>:<storage key>:session:<window>`. It is how the shell comes back as it was when the window is
  loaded again, and it goes when that window is closed. Take it out on signing out as well.
- Layouts on your server are those of the session's person, their changes carry a token, and their size has
  a limit: see [layouts](layouts.md#on-your-server). Store them as text that you do not trust.

### Before going live

1. Signed out, ask for a page of the application as a document. The answer is the sign-in page.
2. Ask for the same page from another program with `Sec-Fetch-Dest: iframe` and no session. The answer is still
   the sign-in page.
3. Every answer has `frame-ancestors 'self'` and no `X-Frame-Options: DENY`: the shell, a page, an error, the
   sign-in page.
4. A page of another site with your application in a frame shows nothing.
5. Both answers have `Vary: Sec-Fetch-Dest`, and nothing personal is kept by a shared cache.
6. The policy of the shell and of the pages allows no inline script.
7. No address in the menu, in a link or in a redirect changes anything when asked for with GET.
8. Signing out in one tab takes the whole browser window to the sign-in page.
9. Two people on the same browser do not get each other's tabs.

[The server's part](server.md#check-that-it-works) has commands for the checks of the headers and of signing in.

## What the library does

### Addresses

A tab shows only addresses of your own site, under your [`scope`](options.md#options).
Wherever an address comes from (a link, a page, a search result, a saved layout, the address bar) it goes
through one check. One that is outside opens in a tab of the browser, with no access to the shell, and only
if it is `http:` or `https:`. One such as `javascript:` is never opened.

### Messages from pages

They are received in one place, which lets a message through only if:

1. it comes from your own origin;
2. the window that sent it is the page of one of the tabs (a frame inside a page, or any other window, is refused);
3. it has the shape of a message the library knows, and its texts are of a sensible length;
4. it was sent by the document that is in the tab now (one that has just been left is refused).

A page listens only to the shell it is in, in the same way. Every message is addressed to your origin, so a
frame that had gone elsewhere would receive nothing.

### Messages between windows

A window that was opened for a tab listens only to the one that opened it,
and the main one only to those it opened for its tabs.

### What is kept

A saved layout is read as if a stranger had written it: a valid one is built from the parts
that make sense. An address in it that a tab may not show is left out.

### Text

Titles, results and names are put in the document as text, so markup in them is shown as written.

### Your content security policy

The library needs no inline script, `eval` or inline style, and nothing from
another site. `default-src 'self'` is enough.

Each of these has a test that fails when the check is taken away.

## What it does not do

Pages of one site can reach each other: a script in one tab can touch the shell and the other tabs, as
any script of your site always could with a window it had opened. Tabbydock does not isolate code you do
not trust. Give such code a site of its own. See
[a script in one page reaches them all](#a-script-in-one-page-reaches-them-all).

## Reporting a problem

Write privately to the maintainers with GitHub's *Report a vulnerability*, in the *Security* tab of
[the repository](https://github.com/tin-cat/tabbydock). Please do not open a public issue for it.
