# Ruby on Rails

For an application under `/office`. Run on Rails 8.1. [The server's part](../server.md) says what this does and why.

## 1. The concern

It answers with the shell when the browser loads a document, and sends the headers with every answer.

**`app/controllers/concerns/answers_with_shell.rb`**

```ruby
module AnswersWithShell
  extend ActiveSupport::Concern

  included do
    # Before the shell is given, or its answer would go without the policy
    content_security_policy do |policy|
      policy.frame_src :self
      policy.frame_ancestors :self
    end

    before_action :answer_with_shell
  end

  private
    def answer_with_shell
      response.headers["Vary"] = [ response.headers["Vary"], "Sec-Fetch-Dest" ].compact.join(", ")
      if request.get? && request.headers["Sec-Fetch-Dest"] == "document"
        render "office/shell", layout: false
      end
    end
end
```

## 2. Its place

In the controller that those of your application come from. Callbacks run in the order they are written, so the ones that say
who may enter go before:

**`app/controllers/office_controller.rb`**

```ruby
class OfficeController < ApplicationController
  # Here, any before_action of yours that checks who is asking
  include AnswersWithShell
end
```

With the authentication that Rails 8 generates there is nothing to add: `ApplicationController` has it, and it runs first.

## 3. The shell

**`app/views/office/shell.html.erb`**

```erb
<% options = {
  home: office_path,
  scope: "/office",
  name: "Office",
  storage: Current.user.id.to_s,
  menu: [ { items: [
    { title: "Home", address: office_path },
    { title: "Orders", address: office_orders_path }
  ] } ]
} %>
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Office</title>
<link rel="stylesheet" href="/assets-tabbydock/tabbydock.css">
<link rel="stylesheet" href="/assets-tabbydock/shell.css">
<script src="/assets-tabbydock/tabbydock.global.js" defer></script>
<body>
<div data-tabbydock>
  <script type="application/json"><%= raw json_escape(options.to_json) %></script>
</div>
</html>
```

`json_escape` makes the options safe to write there. The built files are here in `public/assets-tabbydock/`: `public/assets/`
belongs to Rails.

## Then

- Put [the page's script](../getting-started.md#4-add-the-script-to-your-pages) in the `<head>` of your layout.
- Mark the sign-in page with `<meta name="tabbydock-top">`: [why](../server.md#4-the-sign-in-page).
- [Check that it works](../server.md#check-that-it-works).

A `before_action` in a controller of yours runs after the shell is given. The tab's own request reaches it, and the tab
shows the refusal.
