# Theming

The shell is drawn with CSS variables of its element. Change them after loading `tabbydock.css`:

```css
.tabbydock {
	--tabbydock-accent: #0a7f5a;
	--tabbydock-font: "Inter", sans-serif;
}
```

The showcase, `npm run example`, is a dark shell of cards with round corners, made with these variables
alone ([`shell.css`](../examples/showcase/public/shell.css)). Its Look and feel page changes them while the shell is
open: three styles, light or dark, the tone of the background, the corners and the sizes.

## Light and dark

The shell follows the system. To choose, set `color-scheme` on it:

```css
.tabbydock { color-scheme: dark; }
```

Give a colour for each with `light-dark()`:

```css
.tabbydock { --tabbydock-accent: light-dark(#0a7f5a, #5fd3ab); }
```

Your pages are documents of their own, and take none of this from the shell: they choose light or dark as
they always did. When the person can change it while the shell is open, tell the pages. The showcase keeps what
was chosen in `localStorage`, and the shell and every page read it with the same script and hear of a change by
the `storage` event ([`look.js`](../examples/showcase/public/look.js)).

## Tabler

For an application made with [Tabler](https://tabler.io), load the skin last:

```html
<link rel="stylesheet" href="/assets/tabler.css">
<link rel="stylesheet" href="/assets/tabbydock.css">
<link rel="stylesheet" href="/assets/tabbydock.tabler.css">
```

(`tabbydock/tabler.css` with a build step.) The shell takes its colours, letters and corners from Tabler's
variables, and follows `data-bs-theme` and `data-bs-theme-primary` on the document. Written for Tabler 1.8.
With Tabler's icon font, use `icons: { classes: 'ti ti-' }`. Tabler draws some controls with images written in
its styles: allow them with `img-src 'self' data:` in your policy.

[`examples/tabler`](../examples/tabler/server.mjs) is an application made with it; run it with
`npm run example:tabler`.

## The variables

### Words and colours

| Variable | What it is |
|---|---|
| `--tabbydock-font` | The font |
| `--tabbydock-font-size` | The size of the letters |
| `--tabbydock-text` | Text |
| `--tabbydock-text-quiet` | Text that matters less: the tabs behind, icons |
| `--tabbydock-surface` | The tab in front, menus and dialogs |
| `--tabbydock-surface-quiet` | The shell behind everything |
| `--tabbydock-surface-hover` | What is under the pointer, or chosen in a menu. See-through, so it takes the tone of what it is on |
| `--tabbydock-line` | Lines |
| `--tabbydock-accent` | The tab worked in, the focus, the main button |
| `--tabbydock-accent-text` | Text on the accent |
| `--tabbydock-attention` | The mark of a tab that [asks to be looked at](pages.md#asking-to-be-looked-at), and of its desktop |
| `--tabbydock-attention-text` | The number in it |
| `--tabbydock-shadow` | The shadow of what opens over the shell |
| `--tabbydock-backdrop` | What covers the shell under a dialog |
| `--tabbydock-page` | Behind the pages. White: a page with no background of its own expects it |

### The menu and the bar

| Variable | What it is |
|---|---|
| `--tabbydock-rail-surface` | The background of the menu |
| `--tabbydock-rail-width` | Its width |
| `--tabbydock-rail-folded-width` | Its width folded to the icons |
| `--tabbydock-bar-height` | The height of the bar at the bottom |

### Strips and tabs

| Variable | What it is |
|---|---|
| `--tabbydock-strip-height` | The height of a strip |
| `--tabbydock-strip-surface` | Its background |
| `--tabbydock-tab-width` | The most a tab is wide |
| `--tabbydock-tab-surface` | The background of the tab shown |
| `--tabbydock-tab-line` | The lines at the sides of the tab shown |
| `--tabbydock-tab-surface-focused` | The background of the tab shown in the column worked in: as it comes, that of the others with a little of the accent |
| `--tabbydock-tab-mark` | The thickness of a line under the tab shown, in the accent in the column worked in. `0px` as it comes: no line |
| `--tabbydock-tab-inset` | The space around a tab in its strip: with some, a tab is a pill |
| `--tabbydock-tab-radius` | The corners of a tab |

### Columns, and what opens

| Variable | What it is |
|---|---|
| `--tabbydock-gap` | The space between columns, rows and areas: with some, each part is a card |
| `--tabbydock-radius` | The corners of each part |
| `--tabbydock-divider` | The colour of the lines between columns, rows and areas |
| `--tabbydock-pane-border` | The border of each part, a strip and its page |
| `--tabbydock-control-radius` | The corners of buttons and fields |
| `--tabbydock-dialog-radius` | The corners of menus and dialogs |
| `--tabbydock-speed` | How long things take to move |

Somebody who asks their system for less motion gets none, whatever `--tabbydock-speed` says.

The classes of the elements inside the shell are not part of what the library promises: they may change in
any version. If a variable is missing for what you need, ask for it.
