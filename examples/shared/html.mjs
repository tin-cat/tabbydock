/** What the examples' servers share that needs no server: it is used as it is where a service worker answers */

/** Text from anywhere, made safe to put in HTML */
export const escape = text => String(text).replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);
/** A value to put in a script element as JSON */
export const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');

/**
 * The headers of every answer that is not a file. One address has two answers, and whatever keeps them must keep them
 * apart. The pages are framed by this site and frame only this site. [more] is what an example's policy says besides.
 */
export const headersOf = (more = '') => ({
	'Vary': 'Sec-Fetch-Dest',
	'Content-Security-Policy': "default-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'" + (more && '; ' + more),
	'Cache-Control': 'no-store',
});
