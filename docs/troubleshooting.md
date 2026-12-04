# Troubleshooting

**What this is.** Symptoms, causes and fixes for `@exponentialcms/astro`. **When to use it.** A build fails, a
collection is empty or stale, or the webhook does not work.

Quick example, check what the loader's user can see at the parent node:

```ts
const check = await client.request<{ node: { name: string; children: { totalCount: number } } | null }>(
  '{ node(id: 556) { name children { totalCount } } }',
);
console.log(check.node); // null: the node does not exist or is not readable by this user
```

## Builds and collections

| Symptom | Cause | Fix |
|---|---|---|
| the collection is empty | the parent is not readable by the loader's user, `classes` names no existing class, or `depth` is too small | check with the query above; with depth 1 only direct children count |
| entries are missing | content without a location (warning in the build log), hidden content, content the user may not read | read the warnings; check policies |
| warnings `the page was too complex for the server` | `pageSize` times the selection is over 1000; the loader halved the page size and went on | set a smaller `pageSize` to save the extra requests ([performance.md](performance.md#complexity)) |
| a build fails: `VALIDATION` | a field name in `selection` is not in the schema (naming style, `_field` suffix, removed attribute) | check the schema; fields of a class need `... on <class>` |
| a build fails: `repeated the cursor` / `gave no cursor` | a proxy or CDN caches `POST /api/graphql`, or a server bug | exclude the API from caching; report it with the request id |
| a build fails: `more than N pages` | a very large subtree | raise `maxPages`, or narrow the collection |
| `TypeError` at config load | a selection with unbalanced braces, `#` or `"""` | fix the selection |
| every entry is parsed on every build | your store has no `get` (a custom context), or a selected field changes every time | Astro's context has `get`; remove volatile fields |
| `DISABLED` / HTTP 404 | the API is off in the client's siteaccess | `exp:graphql:enable --siteaccess=<name> --apply` |
| `RATE_LIMITED` | too many requests from the build address | see [performance.md](performance.md#rate-limits) |

## The webhook

| Symptom | Cause | Fix |
|---|---|---|
| 405 on `POST` | the route is prerendered | `export const prerender = false` and an adapter |
| 404 | the route path differs from the URL on the CMS | compare `exp:graphql:webhooks` with `src/pages/` |
| always 401 `bad_signature` | the wrong secret, or a proxy re-encodes the body | check the secret; send the raw body through |
| always 401 `stale_timestamp` | the server's clock is off | sync it with NTP |
| 400 `no event` | the end point sends `Payload=query` | use `Payload=event` |
| 500 | `invalidate` threw | read your server log; the CMS retries |
| the site does not change after a publish | the webhook arrived but `invalidate` did nothing useful, or the CDN ignores the tag header | log `onEvent`; check the CDN's tag header name |
| a TypeError when the route loads | `EXPONENTIAL_WEBHOOK_SECRET` is not set | set it in the host's environment |

## Getting help

Collect the package and client versions, Astro's version and adapter, the build log lines starting with
`exponential:`, and the `requestId` of failing requests (in the client's error).
