/**
 * Parallax, an archive of science fiction films that does not exist, in three desktops: the example to look at first.
 * Run it with `npm run example`.
 *
 * - `shell.html`: the page of the shell, and `public/shell.js`, which makes it and gives the three desktops someone
 *   finds the first time.
 * - `routes.mjs`: what each address answers, and `pages.mjs`: the archive's pages, ordinary HTML. They do little: a
 *   film can be rated, kept for later and watched in a tab.
 */
import { readFileSync } from 'node:fs';
import { serve } from '../shared/serve.mjs';
import { FILES, route, shellOf } from './routes.mjs';

const here = path => new URL(path, import.meta.url);
const SHELL = shellOf(readFileSync(here('shell.html'), 'utf8'));
const files = Object.fromEntries(FILES.map(name => ['/' + name, here('public/' + name)]));

serve({ name: 'The films, in three desktops', port: 4300, shell: () => SHELL, route, files });
