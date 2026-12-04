/**
 * The endpoint for Exponential's webhooks in an Astro site with on-demand rendering:
 *
 *   // src/pages/api/revalidate.ts
 *   import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
 *   export const prerender = false;
 *   export const POST = exponentialWebhookEndpoint({ secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
 *                                                    invalidate: (tags) => cdn.purgeTags(tags) });
 *
 * A static site rebuilds instead: call your build hook from invalidate().
 */

import {
  applyCacheTags,
  cdnCacheTagHeaders,
  createWebhookReceiver,
  webhookResponse,
  type ApplyCacheTagsOptions,
  type CdnName,
  type WebhookReceiverOptions,
} from '@exponentialcms/client';

/**
 * An Astro endpoint for Exponential's webhooks: the client's `createWebhookReceiver(options)` as a handler that
 * takes Astro's context (only `request` is read) and returns the receiver's Response (204 handled, 200 duplicate,
 * 400, 401, 405, 413), reading at most `maxBodyBytes` and verifying the signature over the raw bytes. The endpoint must render on demand: `export const prerender = false`.
 *
 * @param options - The client's `WebhookReceiverOptions`: `secret` and `invalidate` are required.
 * @throws TypeError when the secret is empty.
 *
 * @example
 * ```ts
 * // src/pages/api/revalidate.ts
 * import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
 *
 * export const prerender = false;
 * export const POST = exponentialWebhookEndpoint({
 *   secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
 *   invalidate: (tags) => purgeTags(tags),
 * });
 * ```
 */
export function exponentialWebhookEndpoint(options: WebhookReceiverOptions): (context: { request: Request }) => Promise<Response> {
  const receive = createWebhookReceiver(options);
  return async ({ request }) => webhookResponse(await receive(request));
}

/**
 * The options of {@link cacheTagHeader}: which CDN's header rules, under which name, with which prefix.
 *
 * @example
 * ```ts
 * import { cacheTagHeader, type CacheTagHeaderOptions } from '@exponentialcms/astro';
 *
 * const options: CacheTagHeaderOptions = { cdn: 'fastly', prefix: 'blog-' };
 * cacheTagHeader([{ cacheTags: ['c58', 'l60'] }], options); // { 'Surrogate-Key': 'blog-c58 blog-l60' }
 * ```
 */
export interface CacheTagHeaderOptions {
  /** The CDN whose header rules apply: separator and tag length (default from `name`, else `cloudflare`). */
  cdn?: CdnName;
  /** The header name (default the CDN's own: `Cache-Tag`, `Surrogate-Key`, `Netlify-Cache-Tag`, `Edge-Cache-Tag`). */
  name?: string;
  /** Put in front of every tag (several sites in one CDN zone): letters, digits, `_ . -` only. */
  prefix?: string;
}

const CDN_OF_HEADER: Record<string, CdnName> = {
  'cache-tag': 'cloudflare',
  'surrogate-key': 'fastly',
  'netlify-cache-tag': 'netlify',
  'edge-cache-tag': 'akamai',
  'x-exponential-cache-tags': 'exponential',
};

/**
 * A cache-tag header for a public page rendered from one or more answers: the `cacheTags` of every result, without
 * duplicates, in the format of the CDN (`Surrogate-Key` space-separated, the others comma-separated), each with the
 * optional prefix. Tags that are not plain names (letters, digits, `_ . -`) or are longer than the CDN allows are left
 * out; no tags give `{}`. Tags are never cut: more than 16 000 characters throw the client's `CacheTagOverflowError`.
 * The second argument may still be a header name, as before (`'Netlify-Cache-Tag'`): its CDN's rules then apply.
 *
 * It sees only the answers, not the response, so use it for public pages only. For a page that may be private (a
 * preview, a signed-in visitor, a cookie), use {@link applyCacheTagHeaders}, which never tags such a response.
 *
 * @param results - Results of `client.execute()` (anything with `cacheTags`).
 * @param options - A header name, or {@link CacheTagHeaderOptions} (default `Cache-Tag`, Cloudflare's rules).
 * @throws CacheTagOverflowError when the header would pass 16 000 characters.
 * @throws TypeError for an invalid prefix.
 *
 * @example
 * ```ts
 * import { cacheTagHeader } from '@exponentialcms/astro';
 *
 * const page = await client.execute('{ node(urlAlias: "news") { name } }');
 * const menu = await client.execute('{ children(parentId: 2) { nodes { name } } }');
 * const headers = cacheTagHeader([page, menu]);                              // { 'Cache-Tag': 'ez-all,c58,...' }
 * const fastly = cacheTagHeader([page, menu], { cdn: 'fastly', prefix: 'blog-' }); // { 'Surrogate-Key': 'blog-ez-all blog-c58 ...' }
 * const netlify = cacheTagHeader([page, menu], 'Netlify-Cache-Tag');         // { 'Netlify-Cache-Tag': '...' }
 * ```
 */
export function cacheTagHeader(results: { cacheTags: string[] }[], options: string | CacheTagHeaderOptions = 'Cache-Tag'): Record<string, string> {
  const opts: CacheTagHeaderOptions = typeof options === 'string' ? { name: options } : options;
  const cdn = opts.cdn ?? (opts.name ? CDN_OF_HEADER[opts.name.toLowerCase()] : undefined) ?? 'cloudflare';
  const out = cdnCacheTagHeaders(results.flatMap((r) => r.cacheTags), cdn, opts.prefix ?? '');
  const [value] = Object.values(out);
  if (value === undefined) return {};
  return { [opts.name ?? Object.keys(out)[0] ?? 'Cache-Tag']: value };
}

/**
 * Tags an Astro response for the CDN with the cache tags of every answer it shows, through the client's
 * `applyCacheTags()`: it never makes a response more public than it is. Call it after setting `Cache-Control`.
 * It answers `tagged`; `private` for a response that is private, `no-store` or sets a cookie (every tag and CDN cache
 * header removed, a cookie-setting one made private with `Vary: Cookie`); `skipped` for a status that is not 2xx; and
 * `overflow` when the tags do not fit one header (no tags, no CDN caching, `overflowCacheControl`, default
 * `no-store`).
 *
 * @param headers - The response headers (`Astro.response.headers`), changed in place.
 * @param results - Results of `client.execute()` (anything with `cacheTags`).
 * @param options - The client's `ApplyCacheTagsOptions`: `cdn`, `prefix`, `status`, `overflowCacheControl`.
 * @throws TypeError for an invalid prefix.
 *
 * @example
 * ```ts
 * import { applyCacheTagHeaders } from '@exponentialcms/astro';
 *
 * // in a page with on-demand rendering: Astro.response.headers and Astro.response.status
 * declare const response: { headers: Headers; status: number };
 * const page = await client.execute('{ node(urlAlias: "news") { name } }');
 * response.headers.set('Cache-Control', 'public, s-maxage=300');
 * applyCacheTagHeaders(response.headers, [page], { cdn: 'cloudflare', status: response.status }); // 'tagged'
 * ```
 */
export function applyCacheTagHeaders(
  headers: Headers,
  results: { cacheTags: string[] }[],
  options: ApplyCacheTagsOptions = {},
): 'tagged' | 'private' | 'skipped' | 'overflow' {
  return applyCacheTags(headers, results.flatMap((r) => r.cacheTags), options);
}
