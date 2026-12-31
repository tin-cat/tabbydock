# The server's part

Your application keeps answering as it does today. One thing is added: when the browser asks for a page to fill its
own window, your server gives it the Tabbydock shell. The shell then asks for the page itself, to show it in a tab.

```
The person goes to /office/orders

1. The browser asks for /office/orders, to fill its window    →  you answer with the shell
2. The shell asks for /office/orders, to fill a tab          →  you answer with the page, as always
```

The browser says which of the two it is doing in a header it sends with every request, `Sec-Fetch-Dest`: `document`
for its own window, `iframe` for a tab. Your server reads that header. Your pages, forms and sessions go on
working as before.

## In your framework

Each of these is a page with the files to add, ready to copy. They are run against a real application of each framework
([how](https://github.com/tin-cat/tabbydock/tree/main/tests/frameworks)).

| | |
|---|---|
| [Symfony](frameworks/symfony.md) | A listener and a Twig template |
| [Laravel](frameworks/laravel.md) | A middleware and a Blade view |
| [PHP, with no framework](frameworks/php.md) | One function |
| [Django](frameworks/django.md) | A middleware and a template |
| [Ruby on Rails](frameworks/rails.md) | A concern and a view |
| [Express, and Node](frameworks/express.md) | A middleware |
| [ASP.NET Core](frameworks/aspnet-core.md) | A middleware |
| [Spring Boot](frameworks/spring-boot.md) | An interceptor, a controller and a template |

For any other framework or language, the whole of it is this:

```
if the person may not see this page:
    answer as you always do              (the sign-in page, a refusal, "not found")
else if it is a GET and Sec-Fetch-Dest is "document":
    answer with the shell               (the same HTML for every address)
else:
    answer with the page                 (as you always do)

with every answer, send two headers:
    Vary: Sec-Fetch-Dest
    Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'
```

The sections below explain each part. [`examples/server/server.mjs`](../examples/server/server.mjs) is all of it
in one file of plain Node, with comments that carry the numbers of the sections below. Run it with
`npm run example:server`.

## 1. Two answers for one address

Only one kind of request is answered with the shell: a **GET**, for a **document**, of a page of your application that
the person may see.

Everything else is answered as today:

- A tab asking for its page (`iframe`).
- A form being sent (a POST), and whatever your scripts ask for.
- A program, or an old browser, that sends no such header.
- A page a person sees before signing in, such as the sign-in page itself.
- An error: a page that is not there, or that the person may not see.
- Whatever is outside your application, such as a public site beside it. The [`scope`](options.md#options) option says
  where your application is.

- A page marked [`tabbydock-top`](#4-the-sign-in-page) that somebody signed in can reach. Answered with the shell, it
  would be opened in a tab, ask for the whole window, and be answered with the shell again, without end.
- A download. See [below](#downloads).

The shell is the same HTML for every address. It reads the address it was asked for, and opens that page in a tab.

### Downloads

An address that answers with a file to keep (`Content-Disposition: attachment`) is not a page:

- A plain link to it in a page works as anywhere: the file is downloaded and the tab stays where it is.
- Give such links the `download` attribute. The shell then leaves them to the browser whatever key is held. Without
  it, Ctrl (Cmd) or the middle button opens a tab for the address, which downloads the file and stays empty.
- Answer the address with the file whatever asks for it, a document too. Given the shell, it would open that same
  empty tab.

## 2. The headers

```
Vary: Sec-Fetch-Dest
Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'
```

- `Vary` tells whatever keeps copies of your answers (the browser, a proxy, a CDN) that one address has two, so that
  it never gives the shell where the page was asked for. A CDN that ignores `Vary` must not keep these addresses.
- `frame-src 'self'` lets the shell show pages of your own site only.
- `frame-ancestors 'self'` lets only your own site show your pages in a frame.

If you send a content security policy already, add the two directives to it. The library needs nothing else from the
policy: it has no inline scripts and no inline styles, so it works with `default-src 'self'`.

**`X-Frame-Options`**: if your application sends `DENY`, every tab is blank. Change it to `SAMEORIGIN`. Django and Spring
Security send `DENY` unless told otherwise.

## 3. Who may see it is decided first

Check the session and the permission before choosing between the two answers, as the rule above does. Then:

- Someone who is not signed in is sent to the sign-in page. In the other order they would get an empty shell.
- An address that is forbidden answers so by itself.

Where your framework checks a permission late, inside the code of the page, the shell is given first and the tab shows
the refusal. That is still safe. Each recipe says which checks come before the shell.

Your pages are protected as before: each tab asks for its page on its own, with the person's session, and the
page checks as it always did.

## 4. The sign-in page

When a session ends, the next page a tab asks for is the sign-in page. Signing in there, inside a tab, would leave the
rest of the shell as it was. So the sign-in page says that it wants the whole browser window:

```html
<meta name="tabbydock-top">
```

A page with this mark is never shown in a tab: the shell goes to its address. After signing in, the person comes back
to the shell with its tabs. Use the mark on any other page that must never be in a tab.

Such a page is always answered with the page itself, never with the shell: the sign-in page is, since nobody is
signed in when it is asked for. One that a signed-in person can reach, such as a page that shows a new key once,
has to be [left out of the rule](#1-two-answers-for-one-address) by its address.

The mark is for a change of person. When it is the menu, the language or the permissions of the same person that
change, the shell [takes new options](options.md#options-that-change-while-the-shell-is-open) and nothing is loaded
again: that needs one address that answers them, and a mark in your pages' layout.

## 5. The layouts of each person

This part is optional. The shell can keep its tabs in the browser, and that needs nothing from the server. To keep them on your
server, for people who use several computers, see [layouts kept on the server](layouts.md#on-your-server).

## Check that it works

With `curl`, signed in (`-b` sends your session's cookie):

```sh
# The shell: its HTML has "data-tabbydock" in it
curl -s -b 'session=...' -H 'Sec-Fetch-Dest: document' https://example.com/office/orders

# The page
curl -s -b 'session=...' -H 'Sec-Fetch-Dest: iframe' https://example.com/office/orders

# The two headers, and no "X-Frame-Options: DENY"
curl -s -o /dev/null -D - -b 'session=...' https://example.com/office/orders

# Not signed in: the answer leads to the sign-in page
curl -s -o /dev/null -D - -H 'Sec-Fetch-Dest: document' https://example.com/office/orders
```

When something is wrong:

| What you see | Why |
|---|---|
| The pages, with no shell | The browser sends no `Sec-Fetch-Dest`. It does so only over HTTPS and on `localhost`, so a development host with plain HTTP gets none. Or a proxy in front of your application removes it |
| The shell, with blank tabs | `X-Frame-Options: DENY`, or a `frame-ancestors` or `frame-src` that does not allow your own site. The browser's console says which |
| A shell inside a tab of the shell | The server answers a frame with the shell. The library notices and says so in the console |
| An empty shell after the session ended | The shell is given before the session is checked: see section 3 |
| Now and then the page where the shell should be, or the reverse | Something keeps copies and ignores `Vary` |

## Public pages and search engines

Tabbydock is made for applications that people sign in to. If you put public pages in a shell, a program which
reads your site may be given the shell where it expected the page, depending on the headers it sends. Check what it gets
before you count on those pages being found.
