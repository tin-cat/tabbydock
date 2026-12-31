# Symfony

For an application under `/office`. Run on Symfony 8.2. [The server's part](../server.md) says what this does and why.

## 1. The listener

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`src/EventListener/TabbydockListener.php`**

```php
<?php

namespace App\EventListener;

use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ControllerArgumentsEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Twig\Environment;

final class TabbydockListener
{
    private const SCOPE = '/office';

    public function __construct(private Environment $twig, private Security $security)
    {
    }

    /** After -10000, where Symfony checks #[IsGranted] */
    #[AsEventListener(priority: -10001)]
    public function answerWithShell(ControllerArgumentsEvent $event): void
    {
        $request = $event->getRequest();
        $isDocument = $request->isMethod('GET') && $request->headers->get('Sec-Fetch-Dest') === 'document';
        if ($event->isMainRequest() && $isDocument && $this->isInside($request) && $this->security->getUser()) {
            $event->setController(fn () => new Response($this->twig->render('shell.html.twig')));
            $event->setArguments([]);
        }
    }

    #[AsEventListener]
    public function sendHeaders(ResponseEvent $event): void
    {
        if ($event->isMainRequest() && $this->isInside($event->getRequest())) {
            $response = $event->getResponse();
            $response->setVary('Sec-Fetch-Dest', false);
            $response->headers->set('Content-Security-Policy', "frame-src 'self'; frame-ancestors 'self'");
        }
    }

    private function isInside(Request $request): bool
    {
        return $request->getPathInfo() === self::SCOPE || str_starts_with($request->getPathInfo(), self::SCOPE.'/');
    }
}
```

Symfony finds it by itself.

- Why this event and this priority. Symfony's firewall, with `access_control`, runs on `kernel.request`, before a
  controller is chosen: whoever is not signed in never gets this far. `#[IsGranted]` is checked later, on
  `kernel.controller_arguments`, at priority -10000. The listener is on that event, one step after, so the shell is
  given only for an address the person may see.
- If your application has no `#[IsGranted]`, or you take an earlier event such as `ControllerEvent`, the shell is
  given before that check. That is [still safe](../server.md#3-who-may-see-it-is-decided-first): the tab asks for the page itself,
  and shows the refusal. What changes is that a forbidden address opens the shell with a refusal in a tab, where it
  would have been refused whole.
- If you already send a content security policy, add the two directives there and leave that line out.

## 2. The shell

**`templates/shell.html.twig`**

```twig
{% set options = {
	home: path('office_home'),
	scope: '/office',
	name: 'Office',
	storage: app.user.userIdentifier,
	menu: [{ items: [
		{ title: 'Home', address: path('office_home') },
		{ title: 'Orders', address: path('office_orders') },
	] }],
} %}
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script src="/assets/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock="{{ options|json_encode }}"></div>
</html>
```

The options are the value of the attribute, which Twig escapes as it does any other: there is no `|raw`, and nothing
a name could break out of.
With Tabler, load its styles here too, and [the skin](../theming.md#tabler) after them.

## 3. When the menu or the language changes

A person adds something that has a section of its own in the menu, or chooses another language on their account
page. The shell [asks for its options again](../options.md#options-that-change-while-the-shell-is-open), with nothing
loaded again. Work the options out in one place, with a version that is another when they are:

**`src/Shell/ShellOptions.php`**

```php
<?php

namespace App\Shell;

use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Contracts\Translation\TranslatorInterface;

final class ShellOptions
{
    public function __construct(private UrlGeneratorInterface $urls, private Security $security, private TranslatorInterface $translator)
    {
    }

    /** What can change while the shell is open, with the version it is */
    public function changeable(): array
    {
        $items = [
            ['title' => $this->translator->trans('Home'), 'address' => $this->urls->generate('office_home')],
            ['title' => $this->translator->trans('Orders'), 'address' => $this->urls->generate('office_orders')],
        ];
        if ($this->security->isGranted('ROLE_PAYROLL')) {
            $items[] = ['title' => $this->translator->trans('Payroll'), 'address' => $this->urls->generate('office_payroll')];
        }
        $options = [
            'name' => 'Office',
            'menu' => [['items' => $items]],
            'texts' => ['search' => $this->translator->trans('Search')],
            'pagesVersion' => $this->translator->getLocale(),
        ];

        return $options + ['version' => $this->version($options)];
    }

    public function version(?array $options = null): string
    {
        return substr(hash('xxh128', json_encode($options ?? array_diff_key($this->changeable(), ['version' => 0]))), 0, 12);
    }

    /** Everything, for the shell as it is made */
    public function all(): array
    {
        return $this->changeable() + [
            'home' => $this->urls->generate('office_home'),
            'scope' => '/office',
            'storage' => $this->security->getUser()->getUserIdentifier(),
            'refresh' => $this->urls->generate('office_shell_options'),
        ];
    }
}
```

The menu here depends on a role and on the language, so the version follows both. Put in it whatever yours depends
on. Then three places use it:

- **The shell**: give `all()` to the template in the listener, `$this->twig->render('shell.html.twig', ['options' => $this->options->all()])`, and take the `{% set options %}` out of the template.
- **The address the shell asks**, a controller under the same checks as your pages:

  ```php
  #[Route('/office/shell.json', name: 'office_shell_options')]
  public function shellOptions(ShellOptions $options): JsonResponse
  {
      return new JsonResponse($options->changeable());
  }
  ```

- **Every page**, in the `<head>` of your layout, with the version as a Twig global or from an extension:

  ```twig
  <meta name="tabbydock-refresh" content="{{ shell_version }}">
  ```

Nothing is kept between requests. After the form that changes the language answers, the page that comes back has
another version: the shell asks, takes the new menu and words, and, since `pagesVersion` is another too, loads the
other tabs again in the new language, leaving those with unsaved work. A tab that is not on screen is loaded when it is
shown, and [has its old title until then](../options.md#the-pages-in-the-tabs).

What the shell's own page has that is yours, its `lang` and what you put in the brand or the foot, is not among the
options, and with the built file it stays as it was until the window is loaded again. If you have such words, make the
shell with a script of your own, as in [the last part](#layouts-on-the-server-and-words-of-your-own) of this page.

### A cheaper version

`version()` makes the whole menu and hashes it, for every page. That is right by construction, since nothing can change
without the hash changing, and in an application with a menu like this one it costs nothing you would notice. When the
menu takes queries of its own, or many permission checks, every page pays for them. Then make the version from what
the menu depends on, without making the menu. For instance, with a counter in the person's record, which Symfony has
already read:

```php
/** Raised by hand when the code of the menu or its words change; the number of your release does as well */
private const MADE = '3';

public function version(): string
{
    return implode('-', [self::MADE, $this->translator->getLocale(), $this->security->getUser()->getMenuVersion()]);
}
```

- `getMenuVersion()` is a number of yours. Whatever changes that person's menu raises it, in the same transaction: a
  role given or taken away, a section added. A date of the last change does too, if two changes cannot have the same
  one. For what changes everybody's menu, keep another counter and add it to the list.
- It is now up to you that nothing is left out. What changes the menu and not the version is not seen by an open shell.
  One that changes too often only costs a request.
- `changeable()` has to give this same version. If its version is never the one the pages say, the shell asks again at
  every page.
- In `changeable()`, take the version first and make the menu after. The other way round, a change that comes between the
  two gives an old menu the new version, and nobody asks again.

## Tabs that follow what another tab changes

Each page says what it shows, and the page after a form says what the form changed: the shell then loads again the
tabs that show it, as [What a page can say](../pages.md#saying-what-has-changed) explains. The flash bag is the place
for the second, since it lasts until the next page and no longer. In the controller that takes the form:

```php
$this->addFlash('tabbydock-changed', 'orders order:' . $order->getId());

return $this->redirectToRoute('office_order', ['id' => $order->getId()]);
```

In the `<head>` of your layout, with a block that each template fills with what it shows:

```twig
<meta name="tabbydock-shows" content="{% block shows %}{% endblock %}">
<meta name="tabbydock-changed" content="{{ app.flashes('tabbydock-changed')|join(' ') }}">
```

```twig
{# templates/office/order.html.twig #}
{% block shows %}orders order:{{ order.id }}{% endblock %}
```

Reading the flashes empties them, so the names are said once, by the page the redirect leads to.

## With AssetMapper

The recipe above uses the built files, copied from `node_modules/tabbydock/dist` (or from the package's archive) to
`public/assets`, and needs nothing else. With [AssetMapper](https://symfony.com/doc/current/frontend/asset_mapper.html)
the library can come through the import map:

```sh
php bin/console importmap:require tabbydock tabbydock/page tabbydock/dist/tabbydock.css
```

That brings the three files to `assets/vendor/` and names them in `importmap.php`. The shell is then made by a
script of yours, an entry point of its own beside `app`:

**`assets/shell.js`**

```js
import { browserStorage, createTabbydock } from 'tabbydock';
import 'tabbydock/dist/tabbydock.css';

const element = document.querySelector('[data-shell]');
const { storage, ...options } = JSON.parse(element.dataset.shell);
createTabbydock(element, { ...options, storage: browserStorage(storage) });
```

```php
// importmap.php
'shell' => ['path' => './assets/shell.js', 'entrypoint' => true],
```

`refresh` and `version`, if [your options have them](#3-when-the-menu-or-the-language-changes), are among `options` here
and need nothing more: `refresh` is the address, and the shell asks it.

In `shell.html.twig`, the element is `<div data-shell="{{ options|json_encode }}"></div>`, and
`{{ importmap('shell') }}` takes the place of the two `<script>` and `<link>` lines of the library. In your pages'
own entry point, `assets/app.js`, add `import 'tabbydock/page';`.

The import map that `importmap()` writes is an inline script. If your content security policy forbids those, give it
a nonce as Symfony's page says; the library itself needs none.

### Layouts on the server, and words of your own

This is the whole entry point of an application that keeps the layouts on its server and has a button to sign out in
the foot of the menu, with the options of [part 3](#3-when-the-menu-or-the-language-changes). `storage` and `refresh`
are functions here. `version` and `pagesVersion` stay in `options`, as the server wrote them:

**`assets/shell.js`**

```js
import { createTabbydock } from 'tabbydock';
import 'tabbydock/dist/tabbydock.css';
import { serverStorage } from './layouts.js';

const element = document.querySelector('[data-shell]');
const signOut = document.querySelector('[data-sign-out]');
const { storage: person, refresh: address, ...options } = JSON.parse(element.dataset.shell);

/** Called when a page says the options are stale: what is ours is changed here, and the shell is given the rest */
async function refresh() {
	const response = await fetch(address, { cache: 'no-store', redirect: 'error' });
	if (!response.ok)
		throw new Error('The options answered ' + response.status);
	const { own, ...fresh } = await response.json();
	document.documentElement.lang = own.lang;
	signOut.textContent = own.signOut;
	return fresh;
}

const dock = createTabbydock(element, { ...options, storage: serverStorage(person, element.dataset.token), refresh });
dock.on('error', error => console.error(error));
```

A `search` or `commands` of yours go in the same place, beside `storage`. They are not in the server's answer, so
they stay when the shell takes it.

`assets/layouts.js` is the code in [layouts on your server](../layouts.md#on-your-server), inside
`export function serverStorage(person, token) { ... return storage; }` and with the address of your own controller in
place of `/layouts/`. That page says what the controller has to do.

The shell's page writes the first words, and the element has the token the layouts are saved with:

**`templates/shell.html.twig`, with the import map**

```twig
<!doctype html>
<html lang="{{ app.locale|replace({'_': '-'}) }}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="/assets/shell.css">
{{ importmap('shell') }}
<body>
<div data-shell="{{ options|json_encode }}" data-token="{{ csrf_token('layouts') }}">
	<form data-tabbydock-foot method="post" action="{{ logout_path() }}"><button data-sign-out>{{ 'Sign out'|trans }}</button></form>
</div>
</html>
```

And the address the shell asks gives those words again, beside the options:

```php
#[Route('/office/shell.json', name: 'office_shell_options')]
public function shellOptions(ShellOptions $options, TranslatorInterface $translator): JsonResponse
{
    return new JsonResponse($options->changeable() + ['own' => [
        'lang' => str_replace('_', '-', $translator->getLocale()),
        'signOut' => $translator->trans('Sign out'),
    ]]);
}
```

`own` is no option of the shell, which is why `refresh` takes it out:
[what happens with one it does not know](../options.md#options-that-change-while-the-shell-is-open). These words follow
the language, which the version follows already. If yours depend on something else, put that in the version too.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A check inside a controller (`denyAccessUnlessGranted()`) is not reached when the shell is given. The tab's own request
reaches it, and the tab shows the refusal.
