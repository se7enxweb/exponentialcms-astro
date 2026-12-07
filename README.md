# @exponentialcms/astro

[![CI](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

[Astro](https://astro.build) integration for [Exponential](https://github.com/se7enxweb/exponential): a content loader
for the content layer (Astro 5), and the endpoint that drops cached pages when content changes.

> Status: 1.0.0, not published yet. Peer: `@exponentialcms/client`.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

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
fields (an entry whose fields did not change is not parsed again; a new URL alias or another selection is a change),
and removes entries that are gone. A walk that does not reach the end (a repeated or missing cursor, more than
`maxPages` pages) throws and removes nothing. A content without a location is left out with a warning. Pass a
`schema` to `defineCollection` to validate the data.

```ts
// src/pages/api/revalidate.ts (on-demand rendering)
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
export const prerender = false;
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: async (tags) => { await fetch(import.meta.env.BUILD_HOOK_URL, { method: 'POST' }); },   // or a CDN purge by tag
});
```

`cacheTagHeader(results, { cdn })` gives a public page the tags of the answers it was made from, in the format of
your CDN; `applyCacheTagHeaders(Astro.response.headers, results, { cdn })` tags the response itself and never tags a
private one.

## Features

- **A content loader** for Astro 5's content layer: the content below a node (children or a subtree, filtered by
  class, in a language) becomes a collection, read page by page with cursors.
- **Incremental**: an entry whose fields did not change is not parsed or stored again (digests over every field read).
- **Safe removal**: entries gone from the CMS are deleted, but only after a complete walk; a failed or suspicious walk
  throws and deletes nothing.
- **A webhook endpoint** for on-demand routes: signature check, duplicate deliveries, the cache tags of each event.
- **A cache-tag header** from the answers a page used.
- No import of Astro; the client is a peer dependency; ESM and CommonJS, typed.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes |
| Astro | 5.x content layer | no (stand-ins of the loader context) |
| `@exponentialcms/client` | 1.x | yes (a pinned commit) |
| Adapters (Node, Netlify, Vercel, Cloudflare) | for the endpoint | no |
| Exponential | 6.0 and later, GraphQL API on | contract test against a demo site |

## Documentation

Start at **[docs/README.md](docs/README.md)**, with reading paths for beginners, Astro developers, operations and
maintainers.

| | |
|---|---|
| [Getting started](docs/getting-started.md) | a site from zero |
| [Content loader](docs/content-loader.md) | every loader behavior |
| [Webhook endpoint](docs/webhook-endpoint.md) | set-up, answers, recipes |
| [Configuration](docs/configuration.md) | every option |
| [API reference](docs/api-reference.md) | generated from the source |
| [Static, on-demand, edge](docs/rendering-ssr-ssg-edge.md), [Caching](docs/caching.md) | output modes and freshness |
| [Authentication](docs/authentication.md), [Errors](docs/errors-and-retries.md), [Security](docs/security.md), [Performance](docs/performance.md) | |
| [Languages](docs/i18n.md), [Testing](docs/testing.md), [Troubleshooting](docs/troubleshooting.md), [FAQ](docs/faq.md) | |
| [Exponential background](docs/exponential-background.md), [Glossary](docs/glossary.md), [Upgrading](docs/upgrading.md), [Maintainers](docs/maintainers.md) | |
| [Examples](examples/README.md) | 8 runnable programs |

## Development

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
