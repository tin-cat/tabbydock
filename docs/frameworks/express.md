# Express, and Node

For an application under `/office`. Run on Express 5.3. [The server's part](../server.md) says what this does and why, and
[`examples/server`](../../examples/server/server.mjs) is the same with Node alone.

## 1. The middleware

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`tabbydock.js`**

```js
export function answerWithShell(request, response, next) {
	response.vary('Sec-Fetch-Dest');
	response.set('Content-Security-Policy', "frame-src 'self'; frame-ancestors 'self'");
	if (request.method !== 'GET' || request.get('Sec-Fetch-Dest') !== 'document')
		return next();

	const options = {
		home: '/office',
		scope: '/office',
		name: 'Office',
		storage: request.person.id,
		menu: [{ items: [{ title: 'Home', address: '/office' }, { title: 'Orders', address: '/office/orders' }] }],
	};
	response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script src="/assets/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock>
	<script type="application/json">${JSON.stringify(options).replaceAll('<', '\\u003c')}</script>
</div>
</html>`);
}
```

`replaceAll` is what makes it safe to write the options there: keep it.

## 2. Its place

After the middleware that checks who is asking, and before the pages. Here that is `signedIn`, which sends away whoever is
not signed in and leaves the person in `request.person`:

**`server.js`**

```js
app.use('/office', signedIn, answerWithShell);
```

With [Helmet](https://helmetjs.github.io), add `frameSrc: ["'self'"]` and `frameAncestors: ["'self'"]` to its
`contentSecurityPolicy` directives, and leave that line out of the middleware.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A check inside a route is not reached when the shell is given, and neither is a "not found". The tab's own request reaches
them, and the tab shows the answer.
