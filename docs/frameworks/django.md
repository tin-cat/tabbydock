# Django

For an application under `/office/`. Run on Django 6.1. [The server's part](../server.md) says what this does and why.

## 1. The middleware

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`office/middleware.py`**

```python
from django.shortcuts import render
from django.urls import reverse
from django.utils.cache import patch_vary_headers

SCOPE = "/office/"


class AnswerWithShell:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith(SCOPE):
            patch_vary_headers(response, ["Sec-Fetch-Dest"])
            response.headers["Content-Security-Policy"] = "frame-src 'self'; frame-ancestors 'self'"
        return response

    def process_view(self, request, view_func, view_args, view_kwargs):
        is_document = request.method == "GET" and request.headers.get("Sec-Fetch-Dest") == "document"
        if not (is_document and request.path.startswith(SCOPE) and request.user.is_authenticated):
            return None
        options = {
            "home": reverse("office_home"),
            "scope": SCOPE,
            "name": "Office",
            "storage": request.user.get_username(),
            "menu": [
                {
                    "items": [
                        {"title": "Home", "address": reverse("office_home")},
                        {"title": "Orders", "address": reverse("office_orders")},
                    ]
                }
            ],
        }
        return render(request, "shell.html", {"options": options})
```

If you use Django's own `ContentSecurityPolicyMiddleware`, put `frame-src` and `frame-ancestors` in `SECURE_CSP` and leave
that line out.

## 2. The settings

**`office/settings.py`**

```python
# After the lines that are there. Last, so that it knows who is signed in
MIDDLEWARE += ["office.middleware.AnswerWithShell"]

# Django says DENY when nothing is set, and then every tab is blank
X_FRAME_OPTIONS = "SAMEORIGIN"
```

## 3. The shell

**`office/templates/shell.html`**

```django
{% load static %}<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="{% static 'tabbydock.css' %}">
<link rel="stylesheet" href="{% static 'shell.css' %}">
<script src="{% static 'tabbydock.global.js' %}" defer></script>
<body>
<div data-tabbydock>{{ options|json_script }}</div>
</html>
```

`json_script` writes the element with the options in it, safely.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

`@permission_required` and the checks inside a view are not reached when the shell is given. The tab's own request reaches
them, and the tab shows the refusal.
