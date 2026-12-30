# Shortcuts

Everything the shell does can be done from the keyboard. The whole list, with your changes and your own
commands in it, comes up with **Ctrl+/** (Cmd+/ on a Mac), or from the button at the right of the bar.

The keys work from inside the pages too. Those the browser keeps for itself, such as Ctrl+T and Ctrl+W,
cannot be taken by any page.

## The shell's keys

`run()` and the `shortcuts` option call each action by its name.

| Name | What it does | Written | Windows, Linux | Mac |
|---|---|---|---|---|
| `palette` | Search | `Mod+K` | Ctrl+K | ⌘K |
| `shortcuts` | The list of shortcuts | `Mod+/` | Ctrl+/ | ⌘/ |
| `newTab` | New tab | `Own+T` | Alt+T | ⌃T |
| `closeTab` | Close the tab | `Own+W` | Alt+W | ⌃W |
| `reopenTab` | Reopen the last closed tab | `Own+Shift+T` | Alt+Shift+T | ⌃⇧T |
| `nextTab` | Next tab of the strip | `Own+Period` | Alt+. | ⌃. |
| `previousTab` | Previous tab | `Own+Comma` | Alt+, | ⌃, |
| `moveAhead` | Move the tab ahead in its strip | `Own+Shift+Period` | Alt+Shift+. | ⌃⇧. |
| `moveBack` | Move it back | `Own+Shift+Comma` | Alt+Shift+, | ⌃⇧, |
| `nextArea` | Next column, row or area, and the menu | `F6` | F6 | F6 |
| `previousArea` | Previous one | `Shift+F6` | Shift+F6 | ⇧F6 |
| `back` | Back, in the tab | | Alt+← | ⌘[ |
| `forward` | Forward, in the tab | | Alt+→ | ⌘] |
| `tabMenu` | The menu of the tab | `Own+M` | Alt+M | ⌃M |
| `moveLeft` | Move the tab to the column or area on its left | `Own+Shift+ArrowLeft` | Alt+Shift+← | ⌃⇧← |
| `moveRight` | To the one on its right | `Own+Shift+ArrowRight` | Alt+Shift+→ | ⌃⇧→ |
| `moveUp` | Up: to the main area from the bottom one, or to the top one | `Own+Shift+ArrowUp` | Alt+Shift+↑ | ⌃⇧↑ |
| `moveDown` | Down: to the main area from the top one, or to the bottom one | `Own+Shift+ArrowDown` | Alt+Shift+↓ | ⌃⇧↓ |
| `splitRight` | Put the tab in a new column on the right | `Own+S` | Alt+S | ⌃S |
| `popOut` | Move the tab to its own window | `Own+O` | Alt+O | ⌃O |
| `bringBack` | In that window: back to the main one | `Own+O` | Alt+O | ⌃O |
| `foldRail` | Fold or open the menu | `Own+B` | Alt+B | ⌃B |
| `fold` | [Fold](options.md#folding) the column or row worked in | `Own+J` | Alt+J | ⌃J |
| `unfold` | Open all that is folded | `Own+Shift+J` | Alt+Shift+J | ⌃⇧J |
| `layouts` | Saved layouts | `Own+L` | Alt+L | ⌃L |
| `newDesktop` | New [desktop](options.md#desktops) | `Own+Shift+D` | Alt+Shift+D | ⌃⇧D |
| `nextDesktop` | Next desktop in the list, and from the end to the first | `Own+G` | Alt+G | ⌃G |
| `previousDesktop` | Previous desktop in the list | `Own+Shift+G` | Alt+Shift+G | ⌃⇧G |
| `lastDesktop` | Back to the desktop you were in before this one; again, to this one | `Own+Shift+L` | Alt+Shift+L | ⌃⇧L |
| `moveToDesktop` | Move the tab to another desktop, chosen from a menu | `Own+Shift+M` | Alt+Shift+M | ⌃⇧M |
| `nextAttention` | Go to the next tab that [needs attention](pages.md#asking-to-be-looked-at), in any desktop | `Own+Shift+A` | Alt+Shift+A | ⌃⇧A |

Moving a tab again towards the side it is at takes it to the next area out and, from the last one, to one of its own
along the very edge of the shell.

These have no key until you give them one, and are in the palette or the tab's menu: `reload`, `duplicate`,
`splitLeft`, `splitTop`, `splitBottom`, `renameDesktop`, `colorDesktop`, `closeDesktop` and `resetLayout`, which puts every tab in one
strip of the main area.

## Where the focus is

| On | Keys |
|---|---|
| A strip of tabs | ← and → go along it (↑ and ↓ when it is folded to a side), Home and End to its ends, Enter shows a tab, Delete closes it |
| A line between columns, rows or areas | The arrows move it, Home and End take it to its limits |
| A menu or the palette | ↑ and ↓ choose, Enter does it, Escape closes it. In the palette, Ctrl+Enter (Cmd on a Mac) opens a screen behind, and a saved layout in a new desktop |
| A tab being dragged | Escape leaves it where it was |

## Changing them

```js
shortcuts: { newTab: 'Own+N', popOut: null }
```

`null` takes the key away. Your [commands](options.md#commands) say theirs in `shortcut`.

## How they are written

Parts joined by `+`, the key at the end:

| | |
|---|---|
| `Mod` | Ctrl, and Cmd on a Mac: for what every program calls the same |
| `Own` | Alt, and Ctrl on a Mac: for what is the shell's own. On a Mac, Option writes characters |
| `Ctrl`, `Alt`, `Shift`, `Meta` | The keys themselves |
| The key | A letter, a digit or a sign, or the browser's name of a key: `ArrowLeft`, `Comma`, `F6` |

A letter is the one written on the person's keyboard. On a keyboard of another script, it is the key in
its place.

## Screen readers

The strips are lists of tabs, the lines are separators with a value, and the menus, the palette and the
questions have their roles. Moving, closing and opening tabs is announced, and so is a tab
out of sight that needs attention, and going to another desktop. When a tab closes, the focus goes
to the one shown in its place. All the words are in [`texts`](options.md#texts).
