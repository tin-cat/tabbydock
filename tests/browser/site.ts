/** Builds the project's website and serves it, as a host of files would */
import { buildSite } from '../../scripts/site.mjs';

await buildSite();
await import('../../scripts/serve-site.mjs');
