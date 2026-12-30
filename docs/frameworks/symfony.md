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

- Keep the priority. At an ordinary one the shell is given before `#[IsGranted]` is checked, and a forbidden
  address answers with the shell.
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
<div data-tabbydock>
	<script type="application/json">{{ options|json_encode(constant('JSON_HEX_TAG'))|raw }}</script>
</div>
</html>
```

`JSON_HEX_TAG` is what makes it safe to write the options there: keep it.
With Tabler, load its styles here too, and [the skin](../theming.md#tabler) after them.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A check inside a controller (`denyAccessUnlessGranted()`) is not reached when the shell is given. The tab's own request
reaches it, and the tab shows the refusal.
