# Errors and retries

**What this is.** Every error `@exponentialcms/astro` throws or answers, what each means, and how retries work (they
come from the client). **When to use it.** A build fails in the loader, or the webhook answers something other than
204.

Quick example, the three loader errors that protect your site from an incomplete walk:

```text
exponential: the server said there is a next page but gave no cursor
exponential: the server repeated the cursor <cursor>
exponential: more than <maxPages> pages below node <parentId>
```

## Errors of `exponentialLoader()`

| When | Error | What to do |
|---|---|---|
| making the loader: unbalanced braces in `selection` | `TypeError: The selection has unbalanced braces` | fix the selection |
| making the loader: `#` or `"""` in `selection` | `TypeError: A selection may not hold a comment or a block string` | remove the comment; use a normal string argument |
| `load()`: a request fails | the client's `ExponentialError` (see below) | read its `kind`, `codes`, `requestId` |
| `load()`: `hasNextPage` without `endCursor` | `Error: exponential: the server said there is a next page but gave no cursor` | a server or proxy problem; report it with the request id |
| `load()`: a repeated cursor | `Error: exponential: the server repeated the cursor ...` | as above |
| `load()`: more than `maxPages` pages | `Error: exponential: more than N pages below node P` | raise `maxPages`, or narrow with `classes`/`depth` |
| `load()`: `parseData` refuses an entry | Astro's validation error | fix the schema or the content |

Every `load()` failure leaves the store as it was, except entries already stored in this run: **nothing is deleted**.
Astro reports the error and fails the build or the dev sync.

Warnings (not errors): `exponential: content <id> has no location, left out`.

## Server errors that reach the loader

Through the client, as `ExponentialGraphQLError` (codes) or `ExponentialHttpError`:

| Code | Typical cause in a build |
|---|---|
| `DISABLED` (HTTP 404) | the API is off in the client's siteaccess |
| `VALIDATION` | the selection names a field the schema does not have (naming style, a removed attribute) |
| `COMPLEXITY_LIMIT` | `pageSize` times the selection's fields is over `MaxComplexity` (1000); the loader retries the page with half the size, so it reaches you only for a page of 1 |
| `BAD_USER_INPUT` | a cursor the server did not give (a proxy cached a page), a wrong argument |
| `RATE_LIMITED` (HTTP 429) | many collections from one address; see [performance.md](performance.md) |
| `INTERNAL` | a server error; quote the `requestId` |

A parent node the loader's user may not read is not an error: the list is empty and a complete walk **deletes every
entry** of the collection. Check `parentId` and the user's policies if a collection empties unexpectedly.

## Retries

The loader does not retry itself. Each request is retried by the client: network errors, timeouts, 502/503/504 and
short `Retry-After` waits, up to `retry.attempts` (3) with backoff. For builds that should survive a CMS deploy,
raise them:

```ts
import { createClient } from '@exponentialcms/client';

const cms = createClient({ url: import.meta.env.EXPONENTIAL_URL, retry: { attempts: 8, baseDelayMs: 500, maxDelayMs: 8_000 } });
```

A retried page request uses the same cursor, so a retry never skips or repeats entries.

## Answers of `exponentialWebhookEndpoint()`

| Status | Body | Cause |
|---|---|---|
| 204 | | handled |
| 200 | `duplicate` | a delivery id seen before by this process |
| 400 | `not JSON` / `no event (Payload=event is needed)` | the body; the end point must use `Payload=event` |
| 401 | `missing` / `stale_timestamp` / `bad_signature` | the signature check |
| 405 | `POST only` | another method |
| 413 | the limit | a body over `maxBodyBytes` |
| 500 | Astro's error page | `invalidate` or `onEvent` threw; Exponential retries the delivery |

Making the endpoint throws `TypeError` when `secret` is empty, so an unset environment variable fails as soon as the route module loads, not at the first webhook.

## Errors of `cacheTagHeader()`

None: it never throws. An empty list gives `{}`.
