# Laravel

For an application under `/office`. Run on Laravel 13. [The server's part](../server.md) says what this does and why.

## 1. The middleware

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`app/Http/Middleware/AnswerWithShell.php`**

```php
<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AnswerWithShell
{
    public function handle(Request $request, Closure $next): Response
    {
        $isDocument = $request->isMethod('GET') && $request->header('Sec-Fetch-Dest') === 'document';
        $response = $isDocument ? response()->view('shell') : $next($request);

        $response->setVary('Sec-Fetch-Dest', false);
        $response->headers->set('Content-Security-Policy', "frame-src 'self'; frame-ancestors 'self'");

        return $response;
    }
}
```

## 2. Its place

On your application's routes, with `auth`:

**`routes/web.php`**

```php
use App\Http\Middleware\AnswerWithShell;

Route::middleware(['auth', AnswerWithShell::class])->prefix('office')->group(function () {
    Route::view('/', 'home')->name('office.home');
    Route::view('/orders', 'orders')->name('office.orders');
    Route::view('/payroll', 'payroll')->can('see-payroll');
});
```

And after Laravel's own checks, so that a page a person may not see answers with the refusal:

**`bootstrap/app.php`**

```php
->withMiddleware(function (Middleware $middleware): void {
    $middleware->appendToPriorityList(
        after: \Illuminate\Auth\Middleware\Authorize::class,
        append: \App\Http\Middleware\AnswerWithShell::class,
    );
})
```

## 3. The shell

**`resources/views/shell.blade.php`**

```blade
@php($options = [
    'home' => route('office.home', absolute: false),
    'scope' => '/office',
    'name' => 'Office',
    'storage' => (string) auth()->id(),
    'menu' => [['items' => [
        ['title' => 'Home', 'address' => route('office.home', absolute: false)],
        ['title' => 'Orders', 'address' => route('office.orders', absolute: false)],
    ]]],
])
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
    <script type="application/json">@json($options)</script>
</div>
</html>
```

`@json` makes the options safe to write there. `Js::from()` does not serve here, because it writes a script and this element holds data.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A check inside a controller (`Gate::authorize()`) is not reached when the shell is given. The tab's own request reaches
it, and the tab shows the refusal.
