# Performance

**What this is.** What a build with `@exponentialcms/astro` costs, and how to keep builds fast and within the CMS's
limits. **When to use it.** Builds are slow, hit rate limits, or fail on complexity.

Quick example, a large subtree in smaller, cheaper pages:

```ts
import { exponentialLoader } from '@exponentialcms/astro';

exponentialLoader({ client, parentId: 2, depth: 6, pageSize: 50, selection: 'name url' });
```

## The cost of a load

| Work | Cost |
|---|---|
| requests | `ceil(items / pageSize)` per collection, one after the other |
| server time per request | an uncached list query: roughly 50 ms for 50 items with a few fields on the server's own benchmark |
| parsing | only new or changed entries (by digest) |
| deleting | one pass over the store's keys |

Example: 2 000 articles with `pageSize: 100` are 20 requests, about one or two seconds of CMS time.

## Rate limits

Every request of the build counts against the build machine's limit on the CMS:

| Caller | Default limit |
|---|---|
| anonymous, per IP address | 120 requests per 60 s |
| a personal API key | 600 per 60 s |

Many collections on a shared CI address can reach 120 a minute. The client retries a short `Retry-After`; a long one
fails the build with `ExponentialRateLimitError`. Remedies: larger pages, fewer collections (one loader with several
`classes`, filtered when building pages), a key, or a higher `RateLimitAnonymous` for the build address.

## Complexity

The server refuses queries over `MaxComplexity` (1000), counting a list as `first` times the fields below it. The
loader always reads 5 fields per node; your selection adds its own. With `pageSize: 100` a selection of more than
about 5 fields can be refused with `COMPLEXITY_LIMIT`. The loader then asks for the same page again with half the
size (100, 50, 25 ... down to 1), logs a warning, and goes on with the smaller size, so the build does not fail;
each refusal costs one request. Set `pageSize` yourself to skip those extra requests:

A rough guide (the exact count depends on the server's rules for each field):

| Fields in the selection (incl. nested) | Safe `pageSize` |
|---|---|
| up to 5 | 100 |
| up to 15 | 50 |
| up to 40 | 20 |

## Digests

The digest is over the whole node. A selection that reads something that changes on every request (there is little
in Exponential that does) would defeat it. Keep selections to what pages show.

## Webhook endpoint

The endpoint does a signature check (microseconds) and your `invalidate`. Keep `invalidate` short: Exponential waits
for the answer up to the end point's `Timeout` setting; a slower answer counts as a failure and is retried.

## `cacheTagHeader`

Linear in the number of tags; no cost worth measuring.
