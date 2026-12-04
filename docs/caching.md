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
2. Tag the response with the tags of every query the page ran: `applyCacheTagHeaders(Astro.response.headers,
   results, { cdn })`, which leaves private, cookie-setting and failed responses untagged; or, for a page that is
   always public, `cacheTagHeader(results, { cdn })`.
3. Purge by tag from the webhook endpoint.

Both follow the CDN's rules, through the client's helpers:

| Need | `cacheTagHeader` | `applyCacheTagHeaders` |
|---|---|---|
| Cloudflare `Cache-Tag`, Netlify, Akamai (comma lists) | yes | yes |
| Fastly `Surrogate-Key` (space list) | yes (`{ cdn: 'fastly' }` or the name `Surrogate-Key`) | yes |
| tags that are not plain names (letters, digits, `_ . -`) | left out | left out |
| a header too long for the CDN (16 000 characters) | throws `CacheTagOverflowError` | no tags, no CDN caching, `no-store` (or `overflowCacheControl`) |
| a tag prefix for several sites | `prefix` | `prefix` |
| private, `no-store` or cookie-setting responses | it cannot see the response: public pages only | untagged (`private`); a cookie-setting one is made private with `Vary: Cookie` |
| a status that is not 2xx | it cannot see the response | untagged (`skipped`) |

```ts
import { applyCacheTagHeaders } from '@exponentialcms/astro';

// src/pages/news.astro (on-demand rendering): Astro.response
declare const response: { headers: Headers; status: number };
const page = await client.execute('{ node(urlAlias: "news") { name } }');
response.headers.set('Cache-Control', 'public, s-maxage=600');
const outcome = applyCacheTagHeaders(response.headers, [page], { cdn: 'fastly', prefix: 'blog-', status: response.status });
// 'tagged', 'private', 'skipped' or 'overflow'
```

Use the same `prefix` as the webhook endpoint's `tagPrefix`.

## Previews

The package has no preview support of its own. On-demand pages can use the client's `createPreviewHandler()`,
`previewTokenFromRequest()` and `makePrivate()` (a preview page must never be cached by a CDN). Content collections
are built from published content only: the loader never reads drafts.

## What purges what

| Event | Tags purged | Pages affected |
|---|---|---|
| `publish`/`update` of an article | `c<object>`, `l<node>`, `pl<parent>`, `l<parent>`, `p<parent>`, `dq` | the article, its parent's page, lists below the parent, deeper lists, search pages |
| `move` | as above, old and new parent | both parents' lists |
| `trash`/`delete` | as above | the article (404 next time), lists |
| `clear` | `ez-all` | everything |

Search pages carry the `dq` tag, which every content event purges.
