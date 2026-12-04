# The content loader (deep dive)

**What this is.** Exactly what `exponentialLoader()` does on every `load()`: the query, pagination, entry ids and
data, digests, validation, removal, failure handling, and its limits. **When to use it.** Designing collections,
debugging a build, or deciding page sizes for a large site.

Quick example:

```ts
import { exponentialLoader } from '@exponentialcms/astro';

const loader = exponentialLoader({ client, parentId: 556, classes: ['ng_article'], depth: 3, selection: 'name url' });
await loader.load(loaderContext); // what Astro does at build time and when `astro dev` starts
```

## When Astro calls it

Astro calls `load()` when it syncs content: at `astro build`, when `astro dev` starts, and on `astro sync`. Between
runs Astro keeps the entries in its data store (in its cache directory, between builds), which is why digests matter: an unchanged
entry costs no parsing and no rewrite.

## The query

```graphql
query ExponentialAstroLoader($parentId: Int!, $classes: [String!], $depth: Int, $first: Int, $after: String, $language: String) {
  children(parentId: $parentId, classes: $classes, depth: $depth, first: $first, after: $after, language: $language, sortField: PATH, sortOrder: ASC) {
    pageInfo { hasNextPage endCursor }
    nodes { id remoteId modified location { id } <your selection> }
  }
}
```

| Variable | From |
|---|---|
| `parentId` | `parentId` |
| `depth` | `depth`, default 1 |
| `first` | `pageSize`, default 100 |
| `classes`, `language` | sent only when set |
| `after` | the previous page's `endCursor` (absent on the first page) |

The query is sent through your client, so the client's siteaccess (`X-Siteaccess`), credentials, timeout and retries
apply. The name `ExponentialAstroLoader` lets you find it in the server's logs and stub it in tests.

## Entries

| Part | Value |
|---|---|
| `id` | `String(node.location.id)`: the node id of the location the list reached |
| `data` | the whole node as read: `id` (object id), `remoteId`, `modified`, `location`, and your selection's fields; passed through `parseData` when Astro gives it |
| `digest` | `generateDigest(node)`, or `JSON.stringify(node)` |

Why the node id: a content object can have several locations, and the list returns each location below the parent
separately. One entry per place in the tree matches one page per URL. Use `data.id` for the object.

## Pagination

Pages of `pageSize` are read until `hasNextPage` is false. Sorting by path keeps the order stable, so a cursor taken
from one page still points at the right place on the next request, as long as the list does not change during the
walk. A publish during a long walk can shift items; the next build corrects it.

| Server answer | Loader |
|---|---|
| `hasNextPage: false` | the walk is complete |
| `hasNextPage: true` and a new `endCursor` | next page |
| `hasNextPage: true` and no `endCursor` | throws, deletes nothing |
| `hasNextPage: true` and a cursor already seen | throws, deletes nothing |
| more than `maxPages` pages | throws, deletes nothing |

## Digests and validation

For each node the loader computes the digest and compares it with the stored entry's (`store.get(id)?.digest`):

- the same: skipped (not parsed, not stored);
- different or new: `parseData({ id, data })` (Astro validates against the collection's `schema` and may transform
  the data), then `store.set({ id, data, digest })`.

The digest covers everything read, so a new URL alias, a moved location or a changed field of a related object in
the selection is a change even when the object's `modified` did not move. A changed `selection` changes every
digest: the first build after it parses everything.

Without `store.get` (a context of your own), every entry is parsed and stored on every load.

## Removal

After a complete walk, every key of the store that was not seen in this walk is deleted. Content leaves the
collection when it was trashed, moved outside the parent (or deeper than `depth`), hidden from the loader's user,
had its class removed from `classes`, or lost its translation in a strict setup.

**An incomplete walk deletes nothing**: if any request fails or a cursor check fails, `load()` throws after storing
what it already read, and keeps every other entry. Astro then fails the sync, so a CMS outage fails a build instead
of publishing an empty site.

## Content without a location

A node whose `location` is `null` is skipped with a warning: `exponential: content <id> has no location, left out`.
It is neither stored nor counted as seen, so an entry stored for it earlier is deleted by a complete walk.

## Selections

| Allowed | Refused (TypeError, when the loader is made) |
|---|---|
| fields, aliases, arguments, inline fragments, nested selections | unbalanced `{` `}` |
| `$` in string arguments (kept as written) | `#` (a comment would hide the rest of the line) |
| variables? No: only the loader's variables exist | `"""` block strings |

The selection is code: write it in your config, never from input. The checks catch mistakes, not injection: a
selection with balanced braces can still change the query's structure.

Do not repeat `id`, `remoteId`, `modified` or `location`: they are always read, and an alias of the same name would
clash.

## Several collections

One loader per collection. They share one client (and its rate limit). For a site with many collections, persisted
queries do not help here (the loader sends its own text), so watch the anonymous rate limit of the build machine's
address: see [performance.md](performance.md).

```ts
import { defineCollection } from 'astro:content';
import { exponentialLoader } from '@exponentialcms/astro';

export const collections = {
  articles: defineCollection({ loader: exponentialLoader({ client, parentId: 556, classes: ['ng_article'], depth: 3, selection: 'name url' }) }),
  pages: defineCollection({ loader: exponentialLoader({ client, parentId: 2, classes: ['folder', 'ng_landing_page'], selection: 'name url' }) }),
};
```

## Limits

| Limit | Value | Comes from |
|---|---|---|
| items per request | 100 | the server's `MaxListLimit` |
| requests per walk | `maxPages` (10 000), so at most about a million items | the loader |
| query complexity | the selection's fields times `pageSize` must stay under `MaxComplexity` (1000) | the server; the loader halves the page size on `COMPLEXITY_LIMIT` (down to 1) and goes on |
| one language per loader | | the `language` option |
| cancelling | pass `signal`: every request gets it, an abort throws and deletes nothing | the `signal` option |
