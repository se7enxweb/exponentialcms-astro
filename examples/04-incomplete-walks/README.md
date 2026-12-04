# 04: Incomplete walks

**Shows:** the `maxPages` option, and that `load()` throws without deleting anything when it cannot read the whole
list.

```bash
npm run build && npm run examples -- 04
```

| Cause | Error |
|---|---|
| the server says there is a next page but sends no cursor | `exponential: the server said there is a next page but gave no cursor` |
| the server sends a cursor it sent before | `exponential: the server repeated the cursor <cursor>` |
| more than `maxPages` (10 000) pages | `exponential: more than <maxPages> pages below node <parentId>` |
| a request fails | the client's error (`ExponentialGraphQLError`, `ExponentialNetworkError` ...) |

Why nothing is deleted: entries the walk did not reach may still exist in the CMS. Deleting them would empty pages of
a site because of a network blip. Entries the walk **did** reach before the failure are already stored with their
new data.
