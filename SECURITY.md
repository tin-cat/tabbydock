# Security

Tabbydock puts an application's pages in frames, passes messages between them and decides where links go. A mistake
in any of that can matter to every application that uses it, so reports of security problems are very welcome, and
fixes even more.

## Send the fix with the report

The best report is a pull request. Whoever found the problem understands it better than anyone at that moment, and a
fix that arrives with its explanation is reviewed and released much sooner than a description alone. You are
credited in the changelog, by the name you choose.

A pull request for a security problem has these parts:

1. What is wrong: what an attacker can do, to whom, and what they need for it: a page of another site, a link the
   person clicks, a page of the same application, a network position.
2. How to see it: the smallest steps or code that show it, and the version and browsers you saw it in.
3. Where it comes from: the lines of the code that allow it, and why they do.
4. How the change closes it: what the fix does, why it is enough, and what else you looked at that has the same
   shape.
5. A test that fails without the fix. Every check in the library has one, which fails when the check is taken
   out. [The tests](README.md#running-the-tests) run for anyone who has a copy of the repository.

Without a fix, send the first three parts. A clear report is useful by itself.

## Where to send it

- If it can be used against people today, keep it out of sight until there is a release. On the repository's
  *Security* tab choose *Report a vulnerability*. Only the maintainers see it, and GitHub gives the report a
  private copy of the repository where you can put your fix as a pull request that nobody else sees.
- If it is a hardening, something that makes a mistake harder but that nobody can use as it is, open an ordinary
  [pull request](https://github.com/tin-cat/tabbydock/pulls).

When in doubt, use the private way.

## What counts

Problems in the library itself: its scripts and styles in `src/`, and what is built from them. For example:

- A message from a page that is not the tab's own being obeyed, or a message reaching another site.
- A tab shown an address out of the application, or a link sent somewhere the application did not allow.
- Text of a page, such as its title or the name of a command, being run as code in the window.
- Something kept in the browser by one person being read as another's.

A mistake in the documentation, a recipe or an example that would lead an application to be unsafe counts too:
people copy them.

How an application uses Tabbydock is that application's to get right: who may see a page, its sessions, its content
security policy. [The security page of the documentation](docs/security.md) says what to look for there.

## What happens next

You get an answer saying it was read, and then one saying what was found. A confirmed problem is fixed in a new
version, and the [changelog](CHANGELOG.md) says what it was, in which versions, and who found it.

Until 1.0 only the latest version gets fixes.
