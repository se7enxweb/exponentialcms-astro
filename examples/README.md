# Examples

**What this is.** Runnable programs covering every export of `@exponentialcms/astro`. Each runs against the mock site
([`_mock/site.ts`](_mock/site.ts)) and stand-ins of Astro's loader context ([`_mock/astro.ts`](_mock/astro.ts)),
asserts its results, and runs in CI. **When to use it.** Copy the one closest to your need.

Quick example:

```bash
npm ci && npm run build && npm run examples
```

| # | Example | Shows |
|---|---|---|
| 01 | [content-loader](01-content-loader/) | `exponentialLoader`, `AstroLoader`, entries and variables |
| 02 | [pages-and-removal](02-pages-and-removal/) | `pageSize`, cursors, removal of gone entries |
| 03 | [digests-and-schemas](03-digests-and-schemas/) | `LoaderContext`: `generateDigest`, `parseData`, skipping unchanged entries |
| 04 | [incomplete-walks](04-incomplete-walks/) | `maxPages`, cursor checks, nothing deleted on failure |
| 05 | [selection-rules](05-selection-rules/) | `ExponentialLoaderOptions`, selection checks, content without a location |
| 06 | [webhook-endpoint](06-webhook-endpoint/) | `exponentialWebhookEndpoint`: 204, duplicate, 401, 405 |
| 07 | [cache-tag-header](07-cache-tag-header/) | `cacheTagHeader` |
| 08 | [static-rebuild](08-static-rebuild/) | a build hook from the endpoint, filtered by class |
| 09 | [rich-text-and-images](09-rich-text-and-images/) | `richTextHtml`, `expImageAttributes`: what `RichText.astro` and `ExpImage.astro` render |

Run one: `npm run examples -- 04`. Astro calls `load()` itself in a real site; the examples call it with the
stand-in context so they run without Astro.
