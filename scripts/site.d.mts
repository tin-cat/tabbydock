/** What scripts/site.mjs gives, for the tests, which are checked for types */
export function idOf(heading: string): string;
/** The repository's llms.txt for the website: its links lead to the files themselves */
export function llmsOf(text: string, exists?: (path: string) => boolean): string;
export function linkOf(href: string, source: string, from: string, pages?: { source: string; to: string }[], exists?: (path: string) => boolean): string;
export function buildSite(options?: { siteUrl?: string }): Promise<{ pages: number }>;
