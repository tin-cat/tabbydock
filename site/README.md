# The website

What is published at <https://tabbydock.tin.cat>: files alone, for a host with no server of its own.

```sh
npm install
npm run site
```

Then open <http://localhost:4340>. `npm run site:build` only builds it, in `dist-site/`.

| Address | What it is | Made from |
|---|---|---|
| `/` | The home page: an ordinary page | `home.html`, `home.css`, `home.js` |
| `/docs/` | The documentation, read in a Tabbydock shell | `docs/shell.*`, and the pages below |
| `/docs/pages/` | The pages of the documentation. Each can be read by itself, and offers the shell | The Markdown files of [`docs/`](../docs/README.md), the examples' and the changelog, through `docs/page.*` |
| `/demo/` | The [showcase](../examples/showcase/server.mjs), to try | `examples/showcase`, and `demo/` here |
| `/robots.txt`, `/sitemap.xml` | What search engines are told of: the home page and each page of the documentation, which has a description and a title of its own | The list of pages in `scripts/site.mjs`, where each has its `description` |
| `/llms.txt`, `/llms-full.txt` | For AI assistants: the repository's [`llms.txt`](../llms.txt) with links that lead to the files of the repository, and the whole documentation in one file | `llms.txt` and the Markdown files |

The site is in light only. The demo is dark.

The page's heading, the menu and the buttons are set in [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans); the name by the logo and the headings of the tiles in [Onest](https://fonts.google.com/specimen/Onest). Both are served from the site itself (`fonts/ibm-plex-sans.woff2` and `fonts/onest.woff2`, the Latin part of each, under the SIL Open Font License beside it); the text is in the system's font.

The film at the top of the home page (`film.webm` and the picture it starts with) is recorded from the real demo by `npm run site:video`, and is kept in the repository: record it again when the demo's looks change.

[`scripts/site.mjs`](../scripts/site.mjs) builds it and has the list of the documentation's pages: a new Markdown file
is added there. A link between Markdown files leads to the page of the file it names; a link to any other file of the
repository leads to GitHub; a link to nothing stops the build.

## How a site of files has a shell

A host of files gives one answer for each address, so it cannot do [the server's part](../docs/server.md). The two
shells of the site get round it in two ways:

- The documentation is a shell at one address, `/docs/`, with its pages at others. The address of the tab in
  front is kept after the `#`: [`addressBar: 'hash'`](../docs/options.md#a-site-of-files).
- The demo has forms and answers in JSON, which need a server. A service worker (`demo/worker.js`) is that server,
  in the browser: it runs the showcase's own routes and pages, gives the shell for a document and the page for a
  frame, and sends the same headers. What the forms change is kept in the browser. The first visit to any address
  of the demo installs the worker and loads the address again.

## What a host of files cannot do

It sends no headers of yours. The home page, the documentation's shell and its pages carry their content security
policy in a `<meta>` element, where `frame-ancestors` is not allowed: those pages can be framed by another site. They
are public text, with no session and nothing to press, so there is nothing to gain from it. The demo's pages are
answered by its worker, with the whole policy.

## Counting visits

Every page of the site but the demo's loads `analytics.js`, which counts the visit in the project's own
[Matomo](https://matomo.org) at `garfield.tin.cat`. It does so on the published address only: a preview or a copy
at another address counts nothing. The pages' content security policy names that one server, for the script, for
what it sends and for the picture it falls back to.

## Publishing

[`.github/workflows/site.yml`](../.github/workflows/site.yml) builds the site and publishes it with GitHub Pages. It
runs only when started by hand until `push` is added to it. The site is written to be at the root of its domain or
under a path: set `SITE_URL` when it is not at `https://tabbydock.tin.cat/`.
