# @exponentialcms/astro

[![CI](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

The [Astro](https://astro.build) integration for [Exponential](https://github.com/se7enxweb/exponential), the
maintained PHP CMS, for Astro developers who build a site on Exponential content: a content loader that turns the
content below a node into a collection of Astro's content layer, the webhook endpoint that drops cached pages when
content changes, cache-tag headers for your CDN, and two components, `RichText.astro` for rich text fields and
`ExpImage.astro` for image aliases. The loader and the endpoint import nothing from Astro; ESM and CommonJS, typed.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## Install

> Not on npm yet: until the first release, install from GitHub with
> `npm i github:se7enxweb/exponentialcms-astro` (see [installation](docs/installation.md)).

```bash
npm i @exponentialcms/astro @exponentialcms/client @exponentialcms/richtext
```

Peer dependencies: `@exponentialcms/client` ^1.0.0, `astro` 5 or later, and `@exponentialcms/richtext` ^1.0.0 (needed
only by `RichText.astro` and `@exponentialcms/astro/components`; optional otherwise). The server is Exponential
6.0.15 or later (main) with the GraphQL API switched on in the siteaccess.

## Quick start

A collection of the articles below node 556:

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';

const client = createClient({ url: import.meta.env.EXPONENTIAL_URL, siteaccess: 'site' });

export const collections = {
  articles: defineCollection({
    loader: exponentialLoader({ client, parentId: 556, classes: ['ng_article'], depth: 3,
                                selection: 'name url ... on ng_article { title intro { html } }' }),
  }),
};
```

The loader reads the content below a node page by page (cursors), stores each with its node id and a digest of its
fields (an entry whose fields did not change is not parsed again), and removes entries that are gone. A walk that
does not reach the end throws and removes nothing.

The webhook route of an on-demand site:

```ts
// src/pages/api/revalidate.ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: async () => { await fetch(import.meta.env.BUILD_HOOK_URL, { method: 'POST' }); },   // or a CDN purge by tag
});
```

A rich text field and an image in a page:

```astro
---
import RichText from '@exponentialcms/astro/RichText.astro';
import ExpImage from '@exponentialcms/astro/ExpImage.astro';
// body { xml links { nodeId href } }  image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }
const { node } = Astro.props;
---
<ExpImage image={node.image} alias="i1200" srcSetAliases={['i480', 'i1200']} sizes="100vw" />
<RichText xml={node.body.xml} links={node.body.links} headingOffset={1} as="article" />
```

## API reference

Every export, with an example each: [docs/api-reference.md](docs/api-reference.md) (generated from the TSDoc of the
source by `npm run docs:api`).

| Import | Export | What it is |
|---|---|---|
| `@exponentialcms/astro` | `exponentialLoader(options)`, `AstroLoader`, `LoaderContext` | the content loader |
| `@exponentialcms/astro` | `exponentialWebhookEndpoint(options)` | the webhook route (`POST`) |
| `@exponentialcms/astro` | `cacheTagHeader(results, options)`, `applyCacheTagHeaders(headers, results, options)` | CDN cache-tag headers |
| `@exponentialcms/astro` | `appSecurity(appUrl)` | the `security.allowedDomains` of astro.config |
| `@exponentialcms/astro/RichText.astro` | `RichText` (default) | a rich text field as escaped HTML |
| `@exponentialcms/astro/ExpImage.astro` | `ExpImage` (default) | an `<img>` of an image alias |
| `@exponentialcms/astro/components` | `richTextHtml(props)`, `expImageAttributes(props)` | what the two components render, as functions |

The components, their props and their output: [docs/components.md](docs/components.md).

## Configuration

The main options; every option is in [docs/configuration.md](docs/configuration.md).

| Option | Of | Type | Default | Description |
|---|---|---|---|---|
| `client` | `exponentialLoader` | `Pick<ExponentialClient, 'request'>` | (required) | Sends the loader's query. |
| `parentId` | `exponentialLoader` | `number` | (required) | The node whose content becomes the collection. |
| `selection` | `exponentialLoader` | `string` | (required) | GraphQL fields read for each node. |
| `classes` | `exponentialLoader` | `string[]` | every class | Only content of these class identifiers. |
| `depth` | `exponentialLoader` | `number` | `1` | `1`: the children; more: the subtree that deep. |
| `pageSize` | `exponentialLoader` | `number` | `100` | Items per request. |
| `maxPages` | `exponentialLoader` | `number` | `10000` | A longer walk throws and deletes nothing. |
| `secret` | `exponentialWebhookEndpoint` | `string` | (required) | The webhook signing secret; empty throws `TypeError`. |
| `invalidate` | `exponentialWebhookEndpoint` | `(tags, event) => void \| Promise<void>` | (required) | Purge your cache or trigger a build. |
| `maxBodyBytes` | `exponentialWebhookEndpoint` | `number` | `1048576` | The largest body read (413 beyond). |
| `cdn` | `cacheTagHeader` | `'cloudflare' \| 'fastly' \| 'netlify' \| 'akamai' \| 'exponential'` | `cloudflare` | The CDN's header rules. |
| `xml` / `document` | `RichText` | `string \| null` / `RichTextDocument` | none | The stored XML, or a parsed tree (wins). |
| `links` | `RichText` | `RichTextLink[]` | none | The field's `links` (addresses the server resolved). |
| `resolveLink` | `RichText` | `(link) => string \| null \| undefined` | none | Your address of a link into the site. |
| `renderEmbed`, `renderCustom` | `RichText` | functions returning HTML | embeds left out; custom tags as `div`/`span` | Your HTML: escape what you put in it. |
| `headingOffset` | `RichText` | `number` | `0` | Added to every heading level, at most h6. |
| `as`, `class` | `RichText` | `'div' \| 'article' \| 'section' \| 'main' \| 'aside'`, `string` | no wrapper | A wrapping element. |
| `image`, `alias` | `ExpImage` | Image value, `string` | (required) | The image field and the alias to show. |
| `srcSetAliases`, `sizes` | `ExpImage` | `string[]`, `string` | none | A `srcset` of other aliases by width. |
| `alt` | `ExpImage` | `string` | `''` | Alternative text when the image has none. |
| `loading`, `class` | `ExpImage` | `'lazy' \| 'eager'`, `string` | `lazy` | Loading and class of the `<img>`. |

## Errors

| Error | When |
|---|---|
| `TypeError` | making the loader with a selection that has unbalanced braces, a `#` comment or a `"""` block string; making the endpoint with an empty `secret`; `appSecurity()` with an address that is not http(s) or holds credentials; a cache-tag `prefix` with other characters than letters, digits and `_ . -` |
| `Error` (`exponential: ...`) | `load()` when the walk cannot complete: a page with `hasNextPage` but no cursor, a repeated cursor, more than `maxPages` pages. Nothing is deleted. |
| `ExponentialError` and subclasses (`@exponentialcms/client`) | `load()` when a request fails (GraphQL errors, HTTP, network, timeout, abort) |
| `CacheTagOverflowError` (`@exponentialcms/client`) | `cacheTagHeader()` when the tags exceed what the CDN reads (never a cut header) |

The endpoint does not throw for a bad request: it answers 401 (signature), 405, 413 or 500 (`invalidate` threw).
The components and their helper functions throw nothing: an empty field renders nothing, an unsafe address renders
the text without a link or no image. Every error and what to do: [docs/errors-and-retries.md](docs/errors-and-retries.md).

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes (unit tests, examples, docs) |
| Astro 5 | 5.x (content layer, components) | yes for the components: `RichText.astro` and `ExpImage.astro` are compiled with `@astrojs/compiler` and rendered with Astro 5.18's container API in the unit tests; the loader runs against stand-ins of Astro's loader context, not a real Astro build |
| Astro 6 and 7 | expected to work (the same loader and component APIs) | not tested in CI (Astro 7 needs Node.js 22.23 or later; CI runs Node.js 20 too) |
| Adapters (Node, Netlify, Vercel, Cloudflare) | for the endpoint (a standard `Request` and `Response`) | not tested in CI |
| Bun, Deno, Cloudflare Workers (workerd) | expected to work (standard `fetch`, `Request`, Web Crypto through the client) | not tested in CI |
| TypeScript | 5.x (built with 5.9) | yes |
| Module formats | ESM and CommonJS, both typed | yes (publint, arethetypeswrong) |
| `@exponentialcms/client` | 1.x | yes (a pinned commit) |
| Exponential | 6.0.15 or later (main), GraphQL API switched on | contract test against a demo site |

## Security

- **Keys stay on the server.** An Astro build and on-demand routes run on the server: a personal API key
  (`expk_...`) belongs in a server environment variable (never `PUBLIC_*`), so it never reaches the browser. A
  static build holds only what the key may read: build with an anonymous or a read-only key.
- **The webhook secret** stays on the server; the endpoint checks the HMAC-SHA-256 signature in constant time over
  the raw body, within a timestamp window, and answers repeated deliveries without purging again.
- **Rich text is escaped by construction**: `RichText.astro` inserts the HTML of `toHtml()` of
  `@exponentialcms/richtext`, which escapes every text and attribute, keeps link addresses with a safe scheme only
  (`javascript:` links render their text) and adds `rel="noopener noreferrer"` to `target="_blank"` links. Only the
  HTML your own `renderEmbed` / `renderCustom` return goes in as it is: escape every value you put in it with
  `escapeHtml`.
- **Image addresses** are checked by `imageAttributes()` of the client: `javascript:`, `data:` and `//other-host`
  addresses render no image, width and height are positive integers only.
- `applyCacheTagHeaders()` never tags a private, `no-store` or cookie-setting response.

The model and your part of it: [docs/security.md](docs/security.md).

## Related packages

- [@exponentialcms/client](https://github.com/se7enxweb/exponentialcms-client): the GraphQL client the loader uses
- [@exponentialcms/richtext](https://github.com/se7enxweb/exponentialcms-richtext): the rich text parser and renderer under `RichText.astro`
- [@exponentialcms/query](https://github.com/se7enxweb/exponentialcms-query): typed content queries
- [@exponentialcms/edge](https://github.com/se7enxweb/exponentialcms-edge): caching and purging at the edge
- [@exponentialcms/react](https://github.com/se7enxweb/exponentialcms-react), [@exponentialcms/vue](https://github.com/se7enxweb/exponentialcms-vue): the same `RichText` and `ExpImage` for islands of those frameworks
- [create-exponentialcms](https://github.com/se7enxweb/create-exponentialcms): a new site and front end in one command

## Documentation

Start at **[docs/README.md](docs/README.md)**, with reading paths for beginners, Astro developers, operations and
maintainers.

| | |
|---|---|
| [Getting started](docs/getting-started.md) | a site from zero |
| [Content loader](docs/content-loader.md) | every loader behavior |
| [Webhook endpoint](docs/webhook-endpoint.md) | set-up, answers, recipes |
| [Components](docs/components.md) | `RichText.astro` and `ExpImage.astro` |
| [Configuration](docs/configuration.md) | every option |
| [API reference](docs/api-reference.md) | generated from the source |
| [Static, on-demand, edge](docs/rendering-ssr-ssg-edge.md), [Caching](docs/caching.md) | output modes and freshness |
| [Authentication](docs/authentication.md), [Errors](docs/errors-and-retries.md), [Security](docs/security.md), [Performance](docs/performance.md) | |
| [Languages](docs/i18n.md), [Testing](docs/testing.md), [Troubleshooting](docs/troubleshooting.md), [FAQ](docs/faq.md) | |
| [Exponential background](docs/exponential-background.md), [Glossary](docs/glossary.md), [Upgrading](docs/upgrading.md), [Maintainers](docs/maintainers.md) | |
| [Examples](examples/README.md) | 9 runnable programs |

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). The checks before a pull request:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
