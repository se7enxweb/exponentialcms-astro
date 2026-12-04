// Many entries: pages with cursors; entries that are gone from the CMS are removed from the store.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';
import { articles, childrenPage, fakeAstro } from '../_mock/astro.js';
import { mockSite, show } from '../_mock/site.js';

let tree = articles(7);
const site = mockSite({
  operations: {
    ExponentialAstroLoader: (req) => ({ data: childrenPage(tree, Number(req.variables?.['first']), req.variables?.['after'] as string | undefined) }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });
const loader = exponentialLoader({ client, parentId: 556, selection: 'name', pageSize: 3 });
const astro = fakeAstro();

await loader.load(astro.context);
assert.equal(astro.entries.size, 7);
assert.equal(site.requests.length, 3, '7 entries in pages of 3');
assert.deepEqual(site.requests.map((r) => r.variables?.['after'] ?? null), [null, 'cursor:3', 'cursor:6']);

// an editor trashes two articles; the next build removes their entries
tree = tree.filter((n) => n.id !== 301 && n.id !== 305);
await loader.load(astro.context);
show([...astro.entries.keys()]);
assert.equal(astro.entries.size, 5);
assert.equal(astro.entries.has('861') || astro.entries.has('865'), false);
