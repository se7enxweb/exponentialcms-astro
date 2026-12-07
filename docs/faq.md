# FAQ

**What this is.** Short answers to common questions about `@exponentialcms/astro`. **When to use it.** Before opening
an issue.

Quick example: *How do I get the object id instead of the node id?* It is in the data:

```ts
import { getCollection } from 'astro:content';

const entries = await getCollection('articles');
const objectIds = entries.map((entry) => entry.data['id']); // entry.id is the node id
```

**Does it need Astro installed?**
In your site, yes (Astro 5). The package itself does not import Astro: it works with the shapes Astro hands a loader.

**Does it work with Astro 4?**
Astro 4's legacy content collections do not use loaders. The loader needs Astro 5's content layer (or Astro 4.14+
with the experimental content layer, which is not tested).

**Can a collection hold drafts?**
No. The loader reads published content. Show drafts with the client's preview helpers on on-demand pages.

**Why is the entry id a node id?**
One entry per place in the tree, one page per URL. A content with two locations below the parent is two entries.

**How do I sort entries?**
The loader reads in path order. Sort when building pages: `entries.sort(...)` by a selected field (`published`).

**Can I read several parents into one collection?**
Not with one loader: one `parentId` each. Use a common ancestor with `depth` and `classes`, or two collections.

**Do I need the webhook endpoint?**
No. Without it, the site shows the content of its last build. Rebuild on a schedule, or use the endpoint for fresh
content.

**Why does a static site need `prerender = false` for the endpoint?**
A prerendered endpoint is a file written at build time; it cannot receive `POST` requests.

**Is `cacheTagHeader` the same as the client's `cdnCacheTagHeaders`?**
It is built on it: the same CDN rules (Fastly's spaces, lengths, characters, prefixes, the 16 000 character limit).
For a page that may be private, use `applyCacheTagHeaders`, which is built on the client's `applyCacheTags`.

**Which Exponential versions are supported?**
6.0 and later with the GraphQL API on.

**License?**
MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
