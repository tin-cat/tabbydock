/**
 * What a page says to its shell: a desk for letters. Run it with `npm run example:page`.
 *
 * What to read: the HTML of the letter below, whose marks are all that most pages need; and `public/letter.js`, for
 * what takes a script. Here a tab sleeps after ten seconds out of sight, so that it can be seen.
 */
import { escape, serve } from '../shared/serve.mjs';

const letters = [
	{ to: 'The lighthouse keeper', text: 'The lamp could be seen from our kitchen last night, all the way across the bay. We turned ours off to see it better.\n\nIs it true that you count the seconds aloud?' },
	{ to: 'Aunt Philippa', text: 'The marmalade arrived whole, but for one jar, which the postman says was like that.\n\nWe have finished the postman\'s jar.' },
	{ to: 'Whoever finds this', text: 'If the boat is upside down it is resting. If it is the right way up, please check that I am not in it.' },
];

const page = (title, icon, body, { script = '', attention = 0 } = {}) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
<!-- The tab's icon, by the name the application gives it -->
<meta name="tabbydock-icon" content="${icon}">
${attention ? `<!-- How many things wait here: a number on the tab -->
<meta name="tabbydock-attention" content="${attention}">` : ''}
<!-- In the head, so that the shell hears the page before it has finished loading -->
<script src="/tabbydock/tabbydock.page.global.js"></script>
<link rel="stylesheet" href="/examples.css">
<link rel="stylesheet" href="/letters.css">
${script}
<main>${body}</main>
</html>`;

const SHELL = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Letters</title>
<link rel="stylesheet" href="/tabbydock/tabbydock.css">
<link rel="stylesheet" href="/shell.css">
<script src="/tabbydock/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock>
	<script type="application/json">{ "home": "/", "name": "Letters", "sleepAfter": 10, "icons": { "classes": "sign sign-" }, "storage": "letters" }</script>
</div>
</body>
</html>`;

function route(path, { form }) {
	const index = Number(/^\/letters\/(\d{1,4})$/.exec(path)?.[1] ?? -1);
	const letter = letters[index];
	if (form && letter) {
		Object.assign(letter, { to: (form.get('to') ?? '').trim().slice(0, 80) || 'No one yet', text: (form.get('text') ?? '').slice(0, 5000) });
		return { redirect: path };
	}
	if (form && path === '/letters') {
		if (letters.length < 100)
			letters.push({ to: 'No one yet', text: '' });
		return { redirect: '/letters/' + (letters.length - 1) };
	}
	if (form)
		return null;
	if (path === '/')
		return page('Letters', 'box', `
<h1>Letters not sent</h1>
<p class="quiet">Open two with <kbd>Ctrl</kbd> held (<kbd>⌘</kbd> on a Mac). Leave one alone for ten seconds, out of sight: its icon fades, and its page is unloaded until you go back. Write in the other: its tab gets a dot, never sleeps, and asks before it closes. Begin one: with nothing written in it, its tab has a mark.</p>
<ul class="letters">${letters.map((each, number) => `<li><a href="/letters/${number}"><strong>${escape(each.to)}</strong><span>${escape(each.text.split('\n')[0] || 'Nothing written yet')}</span></a></li>`).join('')}</ul>
<form method="post" action="/letters"><button class="main" data-tabbydock-command="Begin a letter">Begin a letter</button></form>`, { attention: letters.filter(each => !each.text.trim()).length });
	return letter ? page(letter.to, 'letter', `
<!-- Changed, the tab has unsaved work until the form is sent or reset -->
<form method="post" class="letter" data-tabbydock-unsaved>
	<label>To<input name="to" value="${escape(letter.to)}" maxlength="80" autocomplete="off"></label>
	<label>Letter<textarea name="text" rows="11" maxlength="5000">${escape(letter.text)}</textarea></label>
	<p class="quiet" role="status"></p>
	<!-- Each of these is in the palette too, while this tab is in front -->
	<div class="row"><button class="main" data-tabbydock-command="Keep the letter">Keep it</button><button type="reset" data-tabbydock-command="Put it back as it was">Put it back as it was</button><button type="button" data-tabbydock-command="Sign it" data-tabbydock-keywords="name end" data-sign>Sign it</button></div>
</form>`, { script: '<script src="/letter.js" defer></script>' }) : null;
}

const here = path => new URL(path, import.meta.url);
serve({
	name: 'What a page says to its shell', port: 4313, shell: () => SHELL, route,
	files: { '/letter.js': here('public/letter.js'), '/letters.css': here('public/letters.css'), '/shell.css': here('public/shell.css'), '/examples.css': here('../shared/examples.css') },
});
