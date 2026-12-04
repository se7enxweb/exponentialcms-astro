# Caching and revalidation

**What this is.** How an Astro site built on Exponential stays fast and current: what Astro keeps between builds, how
pages are tagged for a CDN, and how webhooks purge or rebuild. **When to use it.** Any production site.

Quick example, tag an on-demand page with the tags of the answers it used:

```ts
// in the frontmatter of an on-demand page (export const prerender = false)
import { cacheTagHeader } from '@exponentialcms/astro';

const page = await client.execute('{ node(urlAlias: "news") { name } }');
const headers = new Headers({ 'Cache-Control': 'public, s-maxage=600' });
for (const [name, value] of Object.entries(cacheTagHeader([page]))) headers.set(name, value);
// Astro.response.headers.set(name, value) does the same inside an .astro page
```

## The caches of an Astro site

| Cache | Where | Purged by |
|---|---|---|
| Astro's data store | Astro's cache directory, between builds | the loader: changed entries are rewritten, gone ones deleted |
| built pages | the static output | a new build (a webhook calls the build hook) |
| a CDN in front of on-demand pages | the CDN | a purge by tag from the webhook endpoint |
| Exponential's own response cache | the CMS | the CMS, on every publish (persisted queries only) |

## Static sites

Every build runs the loaders. Unchanged entries are skipped by digest, so a rebuild after one publish parses one
entry. Trigger builds from the webhook endpoint ([webhook-endpoint.md](webhook-endpoint.md#recipes)). Keep a
fallback: a scheduled build (daily) catches a missed webhook.

## On-demand pages behind a CDN

1. Set `Cache-Control` for the CDN (`public, s-maxage=600, stale-while-revalidate=60`).
2. Tag the response with the tags of every query the page ran: `cacheTagHeader(results)`.
3. Purge by tag from the webhook endpoint.

`cacheTagHeader()` is deliberately small: it joins tags with commas and nothing else. Where its limits matter, use the
client's helpers instead:

| Need | `cacheTagHeader` | client `applyCacheTags` / `cdnCacheTagHeaders` |
|---|---|---|
| Cloudflare `Cache-Tag`, Netlify, Akamai (comma lists) | yes (pass the name) | yes |
| Fastly `Surrogate-Key` (space list) | no: it joins with commas | yes (`'fastly'`) |
| a header too long for the CDN (16 KB) | not checked: the CDN reads part, purges miss | throws or switches caching off |
| a tag prefix for several sites | no | yes |
| leaves private and cookie-setting pages untagged | no | yes |

```ts
import { CacheTagOverflowError, cdnCacheTagHeaders } from '@exponentialcms/client';

const page = await client.execute('{ node(urlAlias: "news") { name } }');
let headers: Record<string, string>;
try {
  headers = { 'Cache-Control': 'public, s-maxage=600', ...cdnCacheTagHeaders(page.cacheTags, 'fastly', 'blog-') };
} catch (error) {
  if (!(error instanceof CacheTagOverflowError)) throw error;
  headers = { 'Cache-Control': 'public, s-maxage=30' }; // too many tags to purge reliably: cache briefly
}
```

`applyCacheTags()` and `makePrivate()` (merging per query into a `Headers` object, refusing private answers) need a
client from 2026-12-04 or later.

## Previews

The package has no preview support of its own. On-demand pages can use the client's `createPreviewHandler()`,
`previewTokenFromRequest()` and `makePrivate()` (a preview page must never be cached by a CDN). Content collections
are built from published content only: the loader never reads drafts.

## What purges what

| Event | Tags purged | Pages affected |
|---|---|---|
| `publish`/`update` of an article | `c<object>`, `l<node>`, `pl<parent>`, `l<parent>` | the article, its parent's page, lists below the parent |
| `move` | as above, old and new parent | both parents' lists |
| `trash`/`delete` | as above | the article (404 next time), lists |
| `clear` | `ez-all` | everything |

Search pages (`dq` tag) are not named by events: give them a short `s-maxage`, or purge `dq` on every event.
