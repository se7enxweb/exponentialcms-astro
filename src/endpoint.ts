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

export function exponentialWebhookEndpoint(options: WebhookReceiverOptions): (context: { request: Request }) => Promise<Response> {
  const receive = createWebhookReceiver(options);
  return async ({ request }) => webhookResponse(await receive(request));
}

/** The Cache-Tag style header for a page rendered from answers (a CDN that purges by tag reads it). */
export function cacheTagHeader(results: { cacheTags: string[] }[], name = 'Cache-Tag'): Record<string, string> {
  const tags = [...new Set(results.flatMap((r) => r.cacheTags))];
  return tags.length ? { [name]: tags.join(',') } : {};
}
