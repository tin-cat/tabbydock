# The recipes, run

[`docs/frameworks`](../../docs/frameworks) has a recipe for each framework. This runs them: for each one, an application
of that framework is made new in a temporary folder, the code is taken out of the recipe's page as it is written there,
and the application is started and asked what [`check.mjs`](check.mjs) asks:

- A document is answered with the shell, and a tab, a script and a request with no header with the page.
- The two headers are there, and no `X-Frame-Options: DENY`.
- Whoever is not signed in is sent to sign in, and what is forbidden or not there says so.
- A name with `</script>` in it cannot end the element the options are written in.
- In a browser, the shell opens with the page in a tab.

```sh
npm run test:frameworks              # all of them
npm run test:frameworks -- laravel   # one
```

It needs Docker and the network: each application is made with its framework's own tools, in the official image of its
language, at the version its recipe names. It takes several minutes, so it is not part of `npm test`. Run it when a
recipe changes, and when a framework has a new version.
