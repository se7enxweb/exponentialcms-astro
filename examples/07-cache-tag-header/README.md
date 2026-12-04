# 07: The cache-tag header

**Shows:** `cacheTagHeader(results, name?)`.

```bash
npm run build && npm run examples -- 07
```

It joins the `cacheTags` of every result (duplicates removed, first-seen order) with commas, under `Cache-Tag` or
the name you pass. An empty list gives `{}`.

It does **not** check the header's length (a CDN reads about 16 KB of tags), check the tags' characters, add a
prefix, or refuse private pages. For those, use the client's `cdnCacheTagHeaders()` or `applyCacheTags()`; see
[docs/caching.md](../../docs/caching.md). Fastly's `Surrogate-Key` wants spaces, not commas: use
`cdnCacheTagHeaders(tags, 'fastly')` for Fastly.
