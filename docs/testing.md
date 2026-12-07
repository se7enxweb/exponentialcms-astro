# Testing with the mock

**What this is.** How to test collections and the webhook endpoint without Astro and without a CMS: a stand-in loader
context, the mock site of the examples, signed webhook requests, and a contract test against a real test site.
**When to use it.** Unit tests of your loaders' options and your `invalidate` logic, and CI.

Quick example, run a loader against an in-memory store:

```ts
import { exponentialLoader, type LoaderContext } from '@exponentialcms/astro';

const entries = new Map<string, unknown>();
const context: LoaderContext = {
  store: { set: (e) => void entries.set(e.id, e), keys: () => entries.keys(), delete: (id) => void entries.delete(id), clear: () => entries.clear() },
  logger: { info: () => undefined, warn: () => undefined },
};
await exponentialLoader({ client, parentId: 2, selection: 'name' }).load(context);
```

## The pieces

| Piece | File | Stands for |
|---|---|---|
| `mockSite()` | [`examples/_mock/site.ts`](../examples/_mock/site.ts) | an Exponential site: a fetch that answers by operation name |
| `fakeAstro()` | [`examples/_mock/astro.ts`](../examples/_mock/astro.ts) | Astro's loader context: a store with digests, a logger, `parseData`, `generateDigest` |
| `childrenPage()`, `articles()` | the same file | answers of the loader's query, with cursors |
| Astro's container API | `astro/container` (Astro's own) | rendering `RichText.astro` / `ExpImage.astro` to a string, as `test/components.test.ts` does |

Copy them into your tests; they are part of the examples, not of the package. The loader's query is named
`ExponentialAstroLoader`, so a mock answers it by that name.

```ts
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';
import { mockSite } from '../examples/_mock/site.js';
import { articles, childrenPage, fakeAstro } from '../examples/_mock/astro.js';

const tree = articles(5);
const site = mockSite({
  operations: {
    ExponentialAstroLoader: (req) => ({ data: childrenPage(tree, Number(req.variables?.['first']), req.variables?.['after'] as string | undefined) }),
  },
});
const astro = fakeAstro();
await exponentialLoader({ client: createClient({ url: 'https://cms.test', fetch: site.fetch }), parentId: 556, selection: 'name', pageSize: 2 }).load(astro.context);
// astro.entries.size === 5, site.requests.length === 3
```

## What to test

| Behavior | How |
|---|---|
| your options reach the server | `site.requests[0].variables` |
| your selection is valid | a contract test (the mock does not validate GraphQL) |
| your schema accepts real data | `fakeAstro({ validate })` with your schema's `parse` |
| removal after a complete walk | load, shrink the tree, load again |
| no deletion on failure | answer `{ status: 503, text: '' }` with `retry: false` and check the seeded entry is kept |
| your webhook `invalidate` | sign a body with the client's `signWebhook()` and call the handler with `{ request }` (example 06) |

## A contract test

The repository's `contract/loader.contract.test.ts` runs the loader against a real site:

```bash
EXPONENTIAL_CONTRACT_URL=https://demo.example.com npm run test:contract   # a demo or test site, never production
```

Run one like it in your project's CI to catch what a mock cannot: a field the schema does not have, a complexity
limit, a parent the anonymous user cannot read.
