# Examples

With Node 24 or later, in a copy of the repository:

```sh
npm install
npm run examples
```

That starts them all, each at its own address. To start only one, use its own command.

## Everything, in one shell

**[The showcase](showcase/server.mjs)**: Fernhollow, a botanic garden that does not exist.
`npm run example`, then <http://localhost:4300>.

It uses all that Tabbydock has. *Tour* goes through it. *Look and feel* changes the shell while you look:
its style, light or dark, its accent and background, its corners and sizes, its language, and how soon tabs sleep.

## One thing each

| | What it shows | Command | Address |
|---|---|---|---|
| [`smallest`](smallest/server.mjs) | A shell from two answers and one element, in one file | `npm run example:smallest` | <http://localhost:4310> |
| [`layouts`](layouts/server.mjs) | Areas, columns, links that open beside, a first layout and saved ones: the planets | `npm run example:layouts` | <http://localhost:4311> |
| [`palette`](palette/server.mjs) | The palette, a search, commands of the shell and of a page, shortcuts: sixteen colours | `npm run example:palette` | <http://localhost:4312> |
| [`page`](page/server.mjs) | What a page says: icon, unsaved work, needing attention, commands; and tabs that sleep after ten seconds: letters not sent | `npm run example:page` | <http://localhost:4313> |
| [`changed`](changed/server.mjs) | Tabs that know when another tab has changed what they show: a list and a board that follow an order changed beside them, and a tab with unsaved work that is marked as out of date: a bakery's orders | `npm run example:changed` | <http://localhost:4316> |
| [`server`](server/server.mjs) | The whole of the server's part: signing in, the headers, each person's layouts, a menu and a language that change while the shell is open: a shelf of books | `npm run example:server` | <http://localhost:4314> |
| [`tabler`](tabler/server.mjs) | An application made with Tabler, and the shell in its skin: a bicycle workshop | `npm run example:tabler` | <http://localhost:4315> |

Each says at the top of its `server.mjs` what to read in it. They are servers written with Node alone.
`smallest` and `server` are whole in one file; the others share [`shared/serve.mjs`](shared/serve.mjs), which
is where an address gets its two answers.

They keep what you do in memory, and start afresh each time.
