/** What scripts/site.mjs gives, for the tests, which are checked for types */
export function idOf(heading: string): string;
export function linkOf(href: string, source: string, from: string, pages?: { source: string; to: string }[], exists?: (path: string) => boolean): string;
export function buildSite(options?: { siteUrl?: string }): Promise<{ pages: number }>;
