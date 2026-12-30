# ASP.NET Core

For an application under `/office`, with MVC, Razor Pages or minimal APIs. Run on .NET 10. [The server's part](../server.md)
says what this does and why.

## 1. The middleware

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`AnswerWithShell.cs`**

```csharp
using System.Security.Claims;
using System.Text.Json;

public class AnswerWithShell(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var (request, response) = (context.Request, context.Response);
        response.Headers.Append("Vary", "Sec-Fetch-Dest");
        response.Headers.ContentSecurityPolicy = "frame-src 'self'; frame-ancestors 'self'";

        var isDocument = HttpMethods.IsGet(request.Method) && request.Headers["Sec-Fetch-Dest"] == "document";
        // With no endpoint there is no such page: that is answered as always
        if (!isDocument || context.GetEndpoint() is null)
        {
            await next(context);
            return;
        }

        var options = JsonSerializer.Serialize(new
        {
            home = "/office",
            scope = "/office",
            name = "Office",
            storage = context.User.FindFirstValue(ClaimTypes.NameIdentifier),
            menu = new[] { new { items = new[] {
                new { title = "Home", address = "/office" },
                new { title = "Orders", address = "/office/orders" },
            } } },
        });
        response.ContentType = "text/html; charset=utf-8";
        await response.WriteAsync($"""
            <!doctype html>
            <html lang="en">
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width">
            <title>Office</title>
            <link rel="stylesheet" href="/assets/tabbydock.css">
            <link rel="stylesheet" href="/assets/shell.css">
            <script src="/assets/tabbydock.global.js" defer></script>
            <body>
            <div data-tabbydock><script type="application/json">{options}</script></div>
            </html>
            """);
    }
}
```

`JsonSerializer` writes `<` as `\u003C` unless it is told otherwise, which makes the options safe to write there.

## 2. Its place

Right after `UseAuthorization`, which has by then sent away whoever may not see the page:

**`Program.cs`**

```csharp
app.UseAuthentication();
app.UseAuthorization();
app.UseWhen(context => context.Request.Path.StartsWithSegments("/office"), office => office.UseMiddleware<AnswerWithShell>());
```

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

This holds for `[Authorize]` and `RequireAuthorization()`. A check inside an action is not reached when the shell is given:
the tab's own request reaches it, and the tab shows the refusal.
