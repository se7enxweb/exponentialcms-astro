# 01: The content loader

**Shows:** `exponentialLoader()`, `AstroLoader`, the entries it stores, the variables it sends.

```bash
npm run build && npm run examples -- 01
```

In a site, the loader goes into `src/content.config.ts`:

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

- The entry id is the **node id** (`location.id`) as a string, not the content object id.
- The data is everything the query read: `id`, `remoteId`, `modified`, `location` (always) and your `selection`.
- The example calls `load()` with a stand-in of Astro's loader context (`examples/_mock/astro.ts`); Astro calls it
  itself at build time and when `astro dev` starts.
