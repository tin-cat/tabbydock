# PHP, with no framework

For an application under `/office`. Run on PHP 8.4. [The server's part](../server.md) says what this does and why.

## 1. The shell

One function, which every page calls once it knows who is asking. It sends the headers and, when the browser loads a
document, the shell in place of the page.

**`tabbydock.php`**

```php
<?php

function answer_with_shell(string $person): void
{
    header('Vary: Sec-Fetch-Dest', false);
    header("Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'");
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' || ($_SERVER['HTTP_SEC_FETCH_DEST'] ?? '') !== 'document') {
        return;
    }
    $options = [
        'home' => '/office/',
        'scope' => '/office/',
        'name' => 'Office',
        'storage' => $person,
        'menu' => [['items' => [
            ['title' => 'Home', 'address' => '/office/'],
            ['title' => 'Orders', 'address' => '/office/orders.php'],
        ]]],
    ];
    ?>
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
    <script type="application/json"><?= json_encode($options, JSON_HEX_TAG | JSON_THROW_ON_ERROR) ?></script>
</div>
</html>
<?php
    exit;
}
```

`JSON_HEX_TAG` is what makes it safe to write the options there: keep it.

## 2. In each page

After the checks the page already makes, and before it writes anything:

**`public/office/orders.php`**

```php
<?php
session_start();
if (!isset($_SESSION['person'])) {
    header('Location: /login.php');
    exit;
}

require __DIR__.'/../../tabbydock.php';
answer_with_shell($_SESSION['person']);
?>
<!doctype html>
<title>Orders</title>
<script src="/assets/tabbydock.page.global.js"></script>
<h1>Orders</h1>
```

If your pages share a file they all include, that is the place for it.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).
