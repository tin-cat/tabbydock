/**
 * The addresses a tab may show: paths of this site, inside the application's scope. Everything that opens an address
 * asks here first, wherever the address came from.
 */
export interface Site {
	origin: string;
	/** The path the application's pages are under: `/` for a whole site, `/office/` for part of one */
	scope: string;
}

/** The path, query and fragment of [address] when a tab may show it, else null. A relative one is read against [base] */
export function tabAddress(site: Site, address: string, base: string = site.origin + site.scope): string | null {
	if (!URL.canParse(address, base))
		return null;
	const url = new URL(address, base);
	// Another scheme (javascript:, data:) has no origin. A blob has that of its site, but its path is never in a scope
	if (url.origin !== site.origin)
		return null;
	const folder = site.scope.endsWith('/') ? site.scope : site.scope + '/';
	if (url.pathname !== site.scope && !url.pathname.startsWith(folder))
		return null;
	return url.pathname + url.search + url.hash;
}

/** The full address of [address] when a tab of the browser may be opened for it, else null: a page of the web, and nothing that runs */
export function webAddress(address: string, base: string): string | null {
	if (!URL.canParse(address, base))
		return null;
	const url = new URL(address, base);
	return /^https?:$/.test(url.protocol) ? url.href : null;
}
