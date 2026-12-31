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
other tabs again in the new language, leaving those with unsaved work.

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

In `shell.html.twig`, the element is `<div data-shell="{{ options|json_encode }}"></div>`, and
`{{ importmap('shell') }}` takes the place of the two `<script>` and `<link>` lines of the library. In your pages'
own entry point, `assets/app.js`, add `import 'tabbydock/page';`.

The import map that `importmap()` writes is an inline script. If your content security policy forbids those, give it
a nonce as Symfony's page says; the library itself needs none.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A check inside a controller (`denyAccessUnlessGranted()`) is not reached when the shell is given. The tab's own request
reaches it, and the tab shows the refusal.
