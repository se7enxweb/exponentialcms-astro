# Static, on-demand, hybrid and edge

**What this is.** Where each part of `@exponentialcms/astro` runs in each Astro output mode, and how to combine the
loader with on-demand pages, adapters and edge runtimes. **When to use it.** Choosing an output mode, or adding an
adapter.

Quick example, a static site whose single on-demand route is the webhook endpoint:

```ts
// src/pages/api/revalidate.ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false; // this route only; the rest of the site stays static
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: async () => {
    await fetch(import.meta.env.BUILD_HOOK_URL, { method: 'POST' });
  },
});
```

## What runs where

| Part | Runs | Needs |
|---|---|---|
| `exponentialLoader` | at content sync: `astro build`, `astro dev` start, `astro sync` | network access to the CMS from the build machine |
| `exponentialWebhookEndpoint` | per request, on the server | on-demand rendering for its route (an adapter) |
| `cacheTagHeader` | wherever you call it; useful only in on-demand pages | the results of your queries |
| your own `client.request()` in pages | at build time for prerendered pages, per request for on-demand ones | |

## Output modes (Astro 5)

| Mode | Pages | Collections | Fresh content by |
|---|---|---|---|
| `static` (default), no adapter | all prerendered | loaded at build | a rebuild, triggered by a webhook to a function **outside** the site (no endpoint can run) |
| `static` with an adapter | prerendered, except routes with `prerender = false` | loaded at build | a rebuild via the site's own webhook endpoint |
| `server` | on demand, except routes with `prerender = true` | loaded at build; on-demand pages may also query the CMS directly | CDN purges by tag, or per-request queries |

Collections are always loaded at build (or dev start) time: an on-demand page that reads `getCollection()` sees the
content of the last build. For content that must be current per request, query the CMS in the page with the client.

## Prerendered pages from a collection

```ts
// src/pages/articles/[id].astro, frontmatter
import { getCollection } from 'astro:content';

export async function getStaticPaths() {
  return (await getCollection('articles')).map((entry) => ({ params: { id: entry.id }, props: { entry } }));
}
```

The URL uses the entry id, which is the node id. To build pages at the CMS's own addresses, select `urlAlias` and
use it as a rest parameter (`[...path].astro`).

## On-demand pages

```ts
// src/pages/news/[...path].astro, frontmatter (export const prerender = false)
import { gql } from '@exponentialcms/client';
import { cacheTagHeader } from '@exponentialcms/astro';

const Page = gql<{ node: { name: string } | null }, { alias: string }>`
  query Page($alias: String) { node(urlAlias: $alias) { name } }
`;
declare const Astro: { params: { path?: string }; response: { headers: Headers; status: number } };
const result = await client.execute(Page, { alias: `news/${Astro.params.path ?? ''}` });
if (!result.data.node) Astro.response.status = 404;
Astro.response.headers.set('Cache-Control', 'public, s-maxage=600');
for (const [name, value] of Object.entries(cacheTagHeader([result]))) Astro.response.headers.set(name, value);
```

(`declare const Astro` stands for Astro's global in a page; it is not needed in a real `.astro` file.)

## Adapters and edge runtimes

The endpoint uses only Web `Request`/`Response` and the client (which uses `fetch` and Web Crypto), so it runs on
every adapter: Node, Netlify (functions and edge), Vercel (serverless and edge), Cloudflare. None of these is tested
in this repository's CI; the code has no adapter-specific branch.

| Adapter | Notes |
|---|---|
| `@astrojs/node` | one long-running process: the duplicate memory of the receiver works across requests |
| `@astrojs/netlify`, `@astrojs/vercel` | serverless instances: duplicates may run `invalidate` twice (harmless for purges and build hooks) |
| `@astrojs/cloudflare` | secrets come from the runtime's `env` (`Astro.locals.runtime.env` in pages); read them in the handler, not at module level |

The loader runs on the **build** machine, never at the edge.

## Choosing

| Content changes | Choose |
|---|---|
| a few times a day, many pages | static + webhook-triggered rebuilds |
| often, or many editors | `server` output for content pages behind a CDN, purged by tag |
| per visitor | on-demand pages with the visitor's credentials (the client's `bearerToken`), never cached publicly |
