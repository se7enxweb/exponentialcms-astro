# Getting started

**What this is.** A guided first hour with `@exponentialcms/astro`: an Astro 5 site whose pages come from an
Exponential site, built ahead of time, rebuilt or purged when editors publish. **When to use it.** You have (or are
starting) an Astro site and want content from Exponential in it.

Quick example, a collection of articles in `src/content.config.ts`:

```ts
import { defineCollection } from 'astro:content';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';

const cms = createClient({ url: import.meta.env.EXPONENTIAL_URL, siteaccess: 'site' });

export const collections = {
  articles: defineCollection({
    loader: exponentialLoader({ client: cms, parentId: 556, classes: ['ng_article'], depth: 3, selection: 'name url' }),
  }),
};
```

## What the package gives you

| Export | Does |
|---|---|
| `exponentialLoader(options)` | a content loader for Astro's content layer: the content below a node becomes a collection |
| `exponentialWebhookEndpoint(options)` | an Astro endpoint that verifies Exponential's webhooks and hands you the cache tags to purge |
| `cacheTagHeader(results, name?)` | a `Cache-Tag` header from the answers a page was rendered from |
| `AstroLoader`, `LoaderContext`, `ExponentialLoaderOptions` | the types of the above |

Everything else (queries in pages, previews, images) is `@exponentialcms/client`, which this package uses.

## Before you start

| You need | Check |
|---|---|
| Astro 5 (the content layer) | `npx astro --version` |
| Node.js 20 or later | `node --version` |
| an Exponential 6 site with the GraphQL API on | `curl -s https://<host>/api/graphql -H 'Content-Type: application/json' -d '{"query":"{siteaccess{name}}"}'` |
| the node id of the content you want (the parent) | the administration shows it; or `{ node(urlAlias: "news") { location { id } } }` |

## Step 1: install

```bash
npm install @exponentialcms/astro @exponentialcms/client
```

Other package managers: [installation.md](installation.md).

## Step 2: the environment

```bash
# .env (never commit it)
EXPONENTIAL_URL=https://cms.example.com
```

Anonymous reads need no key: the loader reads what the role *Anonymous* may read, which is what visitors see. A key
is needed only to read restricted content (see [authentication.md](authentication.md)).

## Step 3: a collection

Put the quick example above into `src/content.config.ts`. The options:

- `parentId`: the node whose content you want;
- `classes`: only these content classes;
- `depth`: 1 for the children, more for the whole subtree;
- `selection`: the GraphQL fields of each entry (an inline fragment per class for class fields).

`id`, `remoteId`, `modified` and `location { id }` are always read. Each entry's id is the **node id**.

## Step 4: pages from the collection

```ts
// src/pages/articles/[id].astro, frontmatter
import { getCollection } from 'astro:content';

export async function getStaticPaths() {
  const articles = await getCollection('articles');
  return articles.map((article) => ({ params: { id: article.id }, props: { article } }));
}
```

The template then reads `Astro.props.article.data.name` and the other fields of your selection.

## Step 5: validate the data (optional)

Give the collection a `schema`, and Astro validates every entry the loader stores:

```ts
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { exponentialLoader } from '@exponentialcms/astro';

export const collections = {
  articles: defineCollection({
    loader: exponentialLoader({ client, parentId: 556, selection: 'name url' }),
    schema: z.object({ name: z.string(), url: z.string().nullable() }),
  }),
};
```

## Step 6: keep it current

Content changes in the CMS; the built site does not, until something tells it.

| Your site | When content changes |
|---|---|
| static (`output: 'static'`) | a webhook triggers a new build; the loader reads again, unchanged entries are skipped by digest |
| on-demand rendered pages behind a CDN | a webhook purges the pages by cache tag |

The webhook endpoint, for both:

```ts
// src/pages/api/revalidate.ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: (tags) => purgeTags(tags),
});
```

And on the CMS: `./console exp:graphql:webhooks --add=astro --url=https://www.example.com/api/revalidate --events=publish,update,move,hide,reveal,trash,delete,clear --apply`.
Details: [webhook-endpoint.md](webhook-endpoint.md) and [caching.md](caching.md).

## Where next

| You want to | Read |
|---|---|
| every loader behavior (pages, digests, removal, failures) | [content-loader.md](content-loader.md) |
| static, on-demand, hybrid, edge | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) |
| every option | [configuration.md](configuration.md) |
| copy-paste programs | [examples/](../examples/README.md) |
