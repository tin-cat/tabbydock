/** The path the archive is under on its site: none when it has the whole of it, as when `server.mjs` runs it */
export let base = '';

/** Says it before any page is asked for */
export function mount(path) {
	base = path;
}
