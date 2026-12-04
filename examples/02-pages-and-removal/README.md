# 02: Pages and removal

**Shows:** the `pageSize` option, cursor pagination (`first`/`after`), and removal of entries that are no longer
below the node.

```bash
npm run build && npm run examples -- 02
```

- The loader reads `pageSize` (default 100, the server's maximum) per request and follows `endCursor` until
  `hasNextPage` is false. The list is sorted by path (`sortField: PATH`), so pages are stable while nothing changes.
- After a **complete** walk, every stored entry whose id was not seen is deleted. That is how trashed, moved-away,
  hidden or no-longer-readable content leaves the collection.
