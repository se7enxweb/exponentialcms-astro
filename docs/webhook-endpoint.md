# The webhook endpoint (deep dive)

**What this is.** How `exponentialWebhookEndpoint()` receives Exponential's webhooks in an Astro site: set-up on both
sides, what it checks, what it answers, and recipes for purging and rebuilding. **When to use it.** Keeping a deployed
Astro site current when editors publish.

Quick example:

```ts
// src/pages/api/revalidate.ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: (tags) => purgeTags(tags),
});
```

## What it is

`exponentialWebhookEndpoint(options)` makes the client's `createWebhookReceiver(options)` and returns an Astro
handler: `({ request }) => Promise<Response>`. Every check and answer is the client's receiver; this package only
adapts it to Astro's handler shape. Astro's `APIContext` has more than `request`; the handler reads nothing else.

## Requirements

- **On-demand rendering for this route**: `export const prerender = false` in the endpoint file, and an adapter
  (Node, Netlify, Vercel, Cloudflare ...). In `output: 'static'` mode without an adapter, endpoints are built to files
  at build time and cannot receive `POST` requests.
- **The secret in the server's environment**, not in the client bundle: a name without `PUBLIC_`.

## Set-up on the CMS

```bash
./console exp:graphql:webhooks --add=astro --url=https://www.example.com/api/revalidate \
    --events=publish,update,move,hide,reveal,trash,delete,clear --siteaccess=site --apply
./console exp:graphql:webhooks --test=astro --apply      # a ping, now
```

The `--apply` run prints the signing secret once. Store it as `EXPONENTIAL_WEBHOOK_SECRET` with your host.

## What happens to a request

1. not `POST`: 405;
2. the body is read, at most `maxBodyBytes` (1 MiB), else 413;
3. the timestamp (300 s window) and the HMAC-SHA-256 signature are checked: 401 `missing`, `stale_timestamp` or
   `bad_signature`;
4. the JSON is parsed: 400 if it is not JSON or has no `data.contentEvent`;
5. a delivery id this process has handled: 200 `duplicate`;
6. the event's tags (`c<object>`, `l<node>`, `pl<parent>`, `l<parent>`, `p<parent>`, and `dq` for content changes;
   `ez-all` for `clear` or an event naming
   nothing; none for `ping`) are prefixed and passed to `invalidate(tags, event)`;
7. `onEvent`, then 204.

If `invalidate` throws, the handler throws, Astro answers 500, and Exponential retries the delivery (30 s, doubling,
up to 8 attempts). The delivery is not remembered, so the retry is processed.

## Recipes

Purge a CDN by tag (the pages carry `cacheTagHeader()` tags):

```ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: async (tags) => {
    const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${String(import.meta.env['CF_ZONE'])}/purge_cache`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${String(import.meta.env['CF_TOKEN'])}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags }),
    });
    if (!response.ok) throw new Error(`purge failed: ${response.status}`);
  },
});
```

Rebuild a static site, only for classes the site shows:

```ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: async (_tags, event) => {
    if (event.event !== 'clear' && !['ng_article', 'folder'].includes(event.classIdentifier ?? '')) return;
    const response = await fetch(import.meta.env.BUILD_HOOK_URL, { method: 'POST' });
    if (!response.ok) throw new Error(`build hook ${response.status}`);
  },
});
```

Debounce rebuilds: an editor publishing ten articles sends ten events. Most hosts coalesce build hooks that arrive
while a build is queued; if yours does not, queue the trigger yourself.

## Duplicates across instances

The receiver remembers delivery ids per server process. Serverless hosts run many short-lived instances, so a retry
may reach a fresh one and run `invalidate` again. Purging twice and queuing a second build are harmless; anything
that is not idempotent needs a shared store (see the client's `docs/webhooks.md`).

## With the client of the tests

This repository's tests pin a client commit whose receiver has no `maxBodyBytes` and checks the signature over the
decoded text. The endpoint uses the client **your** site installs: install a current `@exponentialcms/client` to get
the body limit and raw-byte verification.
