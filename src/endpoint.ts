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

import { createWebhookReceiver, webhookResponse, type WebhookReceiverOptions } from '@exponentialcms/client';

/**
 * An Astro endpoint for Exponential's webhooks: the client's `createWebhookReceiver(options)` as a handler that
 * takes Astro's context (only `request` is read) and returns the receiver's Response (204 handled, 200 duplicate,
 * 400, 401, 405, 413 with a current client). The endpoint must render on demand: `export const prerender = false`.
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
 * A cache-tag header for a page rendered from one or more answers: the `cacheTags` of every result, without
 * duplicates, joined with commas, under `Cache-Tag` or the `name` given. No answers or no tags give `{}`. It does not
 * limit the header's length, check the tags' characters, add a prefix or refuse private pages: for those use the
 * client's `cdnCacheTagHeaders()` or `applyCacheTags()`.
 *
 * @param results - Results of `client.execute()` (anything with `cacheTags`).
 * @param name - The header name (default `Cache-Tag`).
 *
 * @example
 * ```ts
 * import { cacheTagHeader } from '@exponentialcms/astro';
 *
 * const page = await client.execute('{ node(urlAlias: "news") { name } }');
 * const menu = await client.execute('{ children(parentId: 2) { nodes { name } } }');
 * const headers = cacheTagHeader([page, menu]);                       // { 'Cache-Tag': 'ez-all,c58,...' }
 * const netlify = cacheTagHeader([page, menu], 'Netlify-Cache-Tag');  // { 'Netlify-Cache-Tag': '...' }
 * ```
 */
export function cacheTagHeader(results: { cacheTags: string[] }[], name = 'Cache-Tag'): Record<string, string> {
  const tags = [...new Set(results.flatMap((r) => r.cacheTags))];
  return tags.length ? { [name]: tags.join(',') } : {};
}
