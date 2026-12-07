# Configuration reference

**What this is.** Every option of every export of `@exponentialcms/astro`, with type, default and an example, and
the Astro and server settings it depends on. **When to use it.** Whenever you set an option.

Quick example, the loader with every option:

```ts
import { exponentialLoader } from '@exponentialcms/astro';

exponentialLoader({
  client,                   // required: anything with the client's request()
  parentId: 556,            // required: the node the content is below
  selection: 'name url',    // required: the fields of each entry
  classes: ['ng_article'],  // default: every class
  depth: 3,                 // default 1
  pageSize: 50,             // default 100
  language: 'ger-DE',       // default: the siteaccess's language
  maxPages: 2_000,          // default 10 000
});
```

## `exponentialLoader(options)`: `ExponentialLoaderOptions`

| Option | Type | Default | Description |
|---|---|---|---|
| `client` | `Pick<ExponentialClient, 'request'>` | (required) | Sends the loader's query. A client of `@exponentialcms/client`, or any object with a compatible `request()` (a test double). Its retries, timeout, siteaccess and credentials apply. |
| `parentId` | `number` | (required) | The node whose content becomes the collection. |
| `selection` | `string` | (required) | GraphQL fields read for each node, pasted into the query after `id remoteId modified location { id }`. Inline fragments, aliases and arguments are allowed; unbalanced braces, `#` comments and `"""` block strings throw `TypeError` at once. |
| `classes` | `string[]` | every class | Only content of these class identifiers (`children(classes:)`). Unknown identifiers are ignored by the server. |
| `depth` | `number` | `1` | `1`: the direct children; `2` and more: the subtree that deep. |
| `pageSize` | `number` | `100` | Items per request (`first`). The server lowers anything above `MaxListLimit` (100). A page refused with `COMPLEXITY_LIMIT` is asked again with half the size (down to 1), with a warning, and the walk goes on with that size. |
| `language` | `string` | the siteaccess's first language the content has | Exponential locale code, `ger-DE`. Content without that translation is read in the siteaccess's language. |
| `maxPages` | `number` | `10000` | A walk needing more requests throws (and deletes nothing). A guard against a server that never ends a list. |
| `signal` | `AbortSignal` | none | Cancels the walk: every request gets it; an abort throws and deletes nothing. |

Fixed by the package (not options): the query's name `ExponentialAstroLoader`, sorting `PATH ASC`, and the loader's
`name` `exponential`.

Examples:

```ts
import { exponentialLoader } from '@exponentialcms/astro';

// the folders directly below the root of the siteaccess
exponentialLoader({ client, parentId: 2, classes: ['folder'], selection: 'name urlAlias' });

// a whole subtree in German, smaller requests for a slow server
exponentialLoader({ client, parentId: 556, depth: 5, language: 'ger-DE', pageSize: 25, selection: 'name' });
```

## `LoaderContext` (what Astro passes to `load()`)

| Member | Type | Required | Used for |
|---|---|---|---|
| `store.set(entry)` | `(entry: { id; data; digest? }) => unknown` | yes | storing a new or changed entry |
| `store.keys()` | `() => Iterable<string>` | yes | finding entries to delete after a complete walk |
| `store.delete(id)` | `(id: string) => void` | yes | deleting entries that are gone |
| `store.clear()` | `() => void` | yes (type only) | never called by the loader |
| `store.get(id)` | `(id: string) => { digest? } \| undefined` | no | skipping unchanged entries; without it every entry is stored again |
| `logger.info`, `logger.warn` | `(message: string) => void` | yes | the summary line and the "no location" warnings |
| `parseData` | `({ id, data }) => Promise<data>` | no | validation by the collection's `schema`; without it the data is stored as read |
| `generateDigest` | `(data) => string` | no | the digest; without it `JSON.stringify(node)` |

Astro 5 passes all of them. Pass your own only in tests or when running the loader outside Astro.

## `exponentialWebhookEndpoint(options)`: the client's `WebhookReceiverOptions`

| Option | Type | Default | Description |
|---|---|---|---|
| `secret` | `string` | (required) | The webhook end point's signing secret (shown once by `exp:graphql:webhooks --add`). Empty throws `TypeError`. |
| `invalidate` | `(tags: string[], event: ContentEvent) => void \| Promise<void>` | (required) | Purge your cache or trigger a build. Throwing answers 500 and Exponential retries the delivery. |
| `tagPrefix` | `string` | `''` | Put in front of every tag. |
| `onEvent` | `(event, { name, tags, delivery }) => void \| Promise<void>` | none | Called after `invalidate`. |
| `toleranceSeconds` | `number` | `300` | The replay window of the timestamp check. |
| `rememberDeliveries` | `number` | `1000` | Delivery ids remembered per server process to answer repeats with 200. |
| `maxBodyBytes` | `number` | `1048576` | The largest body read (413 beyond); the signature is checked over the raw bytes. |

```ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: (tags) => purgeTags(tags),
  tagPrefix: 'blog-',
  rememberDeliveries: 5_000,
  onEvent: (event, info) => console.log(info.name, event.objectId, info.tags.length),
});
```

## `cacheTagHeader(results, options?)`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `results` | `{ cacheTags: string[] }[]` | (required) | Results of `client.execute()` (or anything with `cacheTags`). |
| `options` | `string \| CacheTagHeaderOptions` | `Cache-Tag` | A header name (as in earlier versions: its CDN's rules apply), or the options below. |

`CacheTagHeaderOptions`:

| Option | Type | Default | Description |
|---|---|---|---|
| `cdn` | `'cloudflare' \| 'fastly' \| 'netlify' \| 'akamai' \| 'exponential'` | from `name`, else `cloudflare` | The CDN's rules: separator (space for Fastly, comma for the others) and longest tag (128 for Akamai, 1024 for the others). |
| `name` | `string` | the CDN's header | The header name to write. |
| `prefix` | `string` | `''` | Put in front of every tag; letters, digits, `_ . -` (`TypeError` otherwise). |

More than 16 000 characters of tags throw the client's `CacheTagOverflowError`.

```ts
import { cacheTagHeader } from '@exponentialcms/astro';

declare const page: { cacheTags: string[] };
cacheTagHeader([page], { cdn: 'fastly', prefix: 'blog-' }); // { 'Surrogate-Key': 'blog-ez-all blog-c58 ...' }
```

## `applyCacheTagHeaders(headers, results, options?)`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `headers` | `Headers` | (required) | The response headers (`Astro.response.headers`), changed in place. Set `Cache-Control` first. |
| `results` | `{ cacheTags: string[] }[]` | (required) | Results of `client.execute()`. |
| `options.cdn` | `CdnName` | `exponential` | The CDN whose tag header is written. |
| `options.prefix` | `string` | `''` | Put in front of every tag. |
| `options.status` | `number` | `200` | The response status; only 2xx is tagged. |
| `options.overflowCacheControl` | `string` | `no-store` | `Cache-Control` when the tags do not fit one header. |

It returns `tagged`, `private`, `skipped` or `overflow`.

## `RichText.astro` and `ExpImage.astro`

The props of the two components (and of `richTextHtml()` and `expImageAttributes()` of
`@exponentialcms/astro/components`) are listed with types and defaults in [components.md](components.md).

## Environment variables

The package reads none itself. The documents use these names; pass them in explicitly (`import.meta.env.X`):

| Name | Holds | Where |
|---|---|---|
| `EXPONENTIAL_URL` | the CMS address | build and server |
| `EXPONENTIAL_API_KEY` | a personal API key, only if the loader must read restricted content | build only; never `PUBLIC_*` |
| `EXPONENTIAL_WEBHOOK_SECRET` | the webhook end point's secret | server only |
| `BUILD_HOOK_URL` | your host's build hook | server only |

In Astro, variables without the `PUBLIC_` prefix never reach the browser.

## Server-side settings

| On the Exponential site | Needed for |
|---|---|
| GraphQL API on in the siteaccess (`exp:graphql:enable`) | the loader |
| the parent node readable by the loader's user (anonymous by default) | the loader |
| a webhook end point (`exp:graphql:webhooks --add`) with `Payload=event` | the endpoint |
| the `graphqlwebhooks` cronjob part running | deliveries are sent |

See [exponential-background.md](exponential-background.md).
