/**
 * Fernhollow, a botanic garden that does not exist, run from one shell: the example with everything Tabbydock has.
 * Run it with `npm run example`.
 *
 * - `shell.html`: the page of the shell, and `public/shell.js`, which makes it.
 * - `routes.mjs`: what each address answers, and `pages.mjs`: the garden's pages, ordinary HTML with a few marks for the shell.
 * - `public/look.*`: the look, shared by the shell and its pages, and changed in Look and feel.
 */
import { readFileSync } from 'node:fs';
import { serve } from '../shared/serve.mjs';
import { FILES, route, shellOf } from './routes.mjs';

const here = path => new URL(path, import.meta.url);
const SHELL = shellOf(readFileSync(here('shell.html'), 'utf8'));
const files = Object.fromEntries(FILES.map(name => ['/' + name, here('public/' + name)]));

serve({ name: 'The garden, with everything Tabbydock has', port: 4300, shell: () => SHELL, route, files });
