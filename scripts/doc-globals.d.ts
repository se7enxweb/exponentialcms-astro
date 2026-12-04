// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with every scripts/doc-*.d.ts). Each stands for something your own Astro site has.
import type { ExponentialClient } from '@exponentialcms/client';
import type { LoaderContext } from '@exponentialcms/astro';

declare global {
  /** A client of your site, as `createClient({ url, siteaccess })` makes it. */
  const client: ExponentialClient;
  /** The Web Request an endpoint received. */
  const request: Request;
  /** The context Astro hands a content loader (its store, logger, parseData, generateDigest). */
  const loaderContext: LoaderContext;
  /** The purge function of your CDN (Cloudflare, Fastly, Netlify ...). */
  function purgeTags(tags: string[]): Promise<void>;
}

export {};
