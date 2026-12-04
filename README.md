# @exponentialcms/astro

[![CI](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-astro/actions/workflows/live.yml)

[Astro](https://astro.build) integration for [Exponential](https://github.com/se7enxweb/exponential): a content loader
for the content layer (Astro 5), and the endpoint that drops cached pages when content changes.

> Status: 1.0.0, not published yet. Peer: `@exponentialcms/client`.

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

`cacheTagHeader(results)` gives a page the tags of the answers it was made from, for a CDN that purges by tag.

## License

GNU General Public License v2.0 or (at your option) any later version. Copyright (C) Exponential Foundation and 7x.
