# 07: The cache-tag header

**Shows:** `cacheTagHeader(results, options?)`, `CacheTagHeaderOptions` and `applyCacheTagHeaders(headers, results, options?)`.

```bash
npm run build && npm run examples -- 07
```

`cacheTagHeader()` builds the tag header of the CDN you name from the `cacheTags` of every result (duplicates
removed, first-seen order), through the client's `cdnCacheTagHeaders()`: commas for Cloudflare, Netlify and Akamai,
spaces for Fastly's `Surrogate-Key`, an optional prefix, tags that are not plain names left out, and
`CacheTagOverflowError` beyond 16 000 characters (never a cut header). A header name as the second argument still
works and picks that CDN's rules. It cannot see the response, so use it for public pages.

`applyCacheTagHeaders()` tags the response headers themselves and never makes a response more public: a private,
`no-store` or cookie-setting response stays untagged (`private`), a non-2xx one too (`skipped`). See
[docs/caching.md](../../docs/caching.md).
