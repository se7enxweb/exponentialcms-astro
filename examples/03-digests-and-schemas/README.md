# 03: Digests and schemas

**Shows:** `LoaderContext.generateDigest`, `LoaderContext.parseData` (a collection `schema`), and when an entry is
parsed and stored again.

```bash
npm run build && npm run examples -- 03
```

| Situation | Parsed and stored again? |
|---|---|
| the node's fields are the same as last time | no |
| any field of the selection changed (a title, a URL alias, a moved location) | yes, even when `modified` did not change |
| the selection itself changed (a field added) | yes: every entry's data differs |
| the store has no `get()` | yes, every time |

The digest is Astro's `generateDigest(node)` when Astro provides it, else `JSON.stringify(node)`. It covers the
whole node as read, not only `modified`.

`parseData` is Astro's validation against the collection's `schema`. An entry that fails validation makes
`load()` throw, so the build fails, as Astro does for any invalid entry.
