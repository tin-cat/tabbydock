# Logo and colours

## Logo files

| File | What it is | Use it |
|---|---|---|
| `logo.svg` | The official logo, in colour | Anywhere; it works on light and dark backgrounds |
| `logo-wordmark.svg` | The logo with the "tabbydock" wordmark, dark text | On light backgrounds |
| `logo-wordmark-dark.svg` | The logo with the wordmark, light text | On dark backgrounds |
| `logo-monochrome.svg` | One colour, outlines only, dark | Where colour is not available, on light backgrounds |
| `logo-monochrome-light.svg` | One colour, outlines only, light | Where colour is not available, on dark backgrounds |

The wordmark is set in [Onest](https://github.com/googlefonts/onest) (SIL Open Font License), between
SemiBold and Bold (weight 680), drawn as outlines so the files need no font.

## Colour palette

| Name | Value | In the logo |
|---|---|---|
| Sky | `#3fbdf2` | Left area |
| Pink | `#ec4d9f` | Right area |
| Sun | `#ffd754` | Bottom area |
| Violet | `#5d5494` | Centre area |
| Ink | `#1a1433` | Text and outlines on light backgrounds |
| Paper | `#f4f1ff` | Text and outlines on dark backgrounds |

## The pictures of the README

`readme/` has what the repository's `README.md` shows: `film.gif`, the film of the website's home page, and one
picture for each thing in its list. They are made from the website with `npm run readme:pictures`, which needs
`ffmpeg` and `gifsicle`. Run it after the film or the tiles of the home page change.
