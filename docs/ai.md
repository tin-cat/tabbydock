# Building with an AI assistant

Tabbydock is written to be used with an AI assistant: Claude Code, Cursor, Copilot, or any other that reads files.
The repository has one file made for it, [`llms.txt`](../llms.txt), which the website serves too. You point the
assistant at it, and it finds there all it needs.

## 1. Point your assistant at it

Say it in your own words. This is enough:

```
Read https://tabbydock.tin.cat/llms.txt, then add Tabbydock to this application.
```

An assistant that cannot browse the web reads the same file from the package, once it is installed:

```
Read node_modules/tabbydock/llms.txt, then add Tabbydock to this application.
```

| Where `llms.txt` is | When to use it |
|---|---|
| `node_modules/tabbydock/llms.txt` | Always, once installed: it matches the version you have |
| `https://tabbydock.tin.cat/llms.txt` | Before installing, or to paste into a chat: the same file, with links that lead to the files of the repository |
| `https://tabbydock.tin.cat/llms-full.txt` | The whole documentation in one file, for an assistant that can read only one address |

## 2. What the assistant finds there

`llms.txt` is short. It says where each thing is in the documentation, and what not to do.

| In the file | What it is for |
|---|---|
| What Tabbydock is, in a few lines | So that the assistant does not mistake it for something else |
| Rules for assistants | What not to guess, and the mistakes that look reasonable and are wrong |
| The documentation, page by page | Each with one line that says what is in it |
| The examples | A working one to start from, for each thing |

The documentation and the examples it names come inside the package too, under `node_modules/tabbydock/docs/` and
`node_modules/tabbydock/examples/`, so the assistant reads the ones of your version.

## 3. Ask for one thing at a time

Follow the order of [getting started](getting-started.md). Each of these is a good request by itself:

| Ask for | Such as |
|---|---|
| The shell | "Write the shell page for this application, with a menu made from our current navigation." |
| The back end's part | "Send the shell from our back end, following the recipe for our framework." |
| The base template | "Take the header and the side menu out of our base template: the shell has them now." |
| The sign-in page | "Mark the sign-in page so that it is never shown in a tab." |
| The pages | "Add the page's script to our pages, and mark the forms that can have unsaved work." |
| Checking it | "Check that it works, with the curl lines of the server's documentation." |

## 4. Check what it wrote

An assistant can write something that works and is still wrong. These are the ones to look for, and `llms.txt`
tells the assistant about each:

| If it | Then |
|---|---|
| Decides between the shell and the page with a query parameter or a script | Wrong: the back end decides by the `Sec-Fetch-Dest` header, [as here](server.md) |
| Loosens your content security policy "to make it work" | Wrong: Tabbydock needs no inline script |
| Sends the shell before checking that the person may see the page | Wrong: [who may see it is decided first](server.md#3-who-may-see-it-is-decided-first) |
| Uses an option or a function that is not in [the options](options.md) | It guessed: ask it to show where the documentation says so |
| Makes pages talk to the shell with messages of its own | Wrong: [the page's script](pages.md) is the way |

## Keep it in your project's instructions

If your assistant reads a file of instructions in your project, such as `CLAUDE.md`, `AGENTS.md` or
`.cursor/rules`, add one line to it, and it will not have to be told again:

```
This application uses Tabbydock. Before writing code for it, read node_modules/tabbydock/llms.txt.
```
