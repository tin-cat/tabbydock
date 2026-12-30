# Spring Boot

For an application under `/office`, with Spring Security and Thymeleaf. Run on Spring Boot 4.
[The server's part](../server.md) says what this does and why.

## 1. The interceptor

It gives the shell when the browser loads a document.

**`src/main/java/com/example/office/AnswerWithShell.java`**

```java
package com.example.office;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class AnswerWithShell implements WebMvcConfigurer, HandlerInterceptor {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/office/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        response.addHeader("Vary", "Sec-Fetch-Dest");
        boolean isDocument = request.getMethod().equals("GET") && "document".equals(request.getHeader("Sec-Fetch-Dest"));
        // What is not a method of a controller is no page: that is answered as always
        if (!isDocument || !(handler instanceof HandlerMethod)) {
            return true;
        }
        request.getRequestDispatcher("/shell").forward(request, response);
        return false;
    }
}
```

## 2. The headers

Spring Security forbids every frame when nothing is set, and then every tab is blank. In your `SecurityFilterChain`:

**`src/main/java/com/example/office/SecurityConfig.java`**

```java
http.headers(headers -> headers
    .frameOptions(frame -> frame.sameOrigin())
    .contentSecurityPolicy(policy -> policy.policyDirectives("frame-src 'self'; frame-ancestors 'self'")));
```

## 3. The shell

**`src/main/java/com/example/office/ShellController.java`**

```java
package com.example.office;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class ShellController {

    @GetMapping("/shell")
    public String shell(Principal person, Model model) {
        model.addAttribute("options", Map.of(
            "home", "/office",
            "scope", "/office",
            "name", "Office",
            "storage", person.getName(),
            "menu", List.of(Map.of("items", List.of(
                Map.of("title", "Home", "address", "/office"),
                Map.of("title", "Orders", "address", "/office/orders"))))));
        return "shell";
    }
}
```

**`src/main/resources/templates/shell.html`**

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/shell.css">
<script src="/assets/tabbydock.global.js" defer></script>
</head>
<body>
<div data-tabbydock><script type="application/json" th:inline="javascript">[[${options}]]</script></div>
</body>
</html>
```

`th:inline="javascript"` with double brackets writes the options as JSON, safely.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

Rules in `authorizeHttpRequests` are checked before the shell is given. `@PreAuthorize` on a controller is not reached:
the tab's own request reaches it, and the tab shows the refusal.
