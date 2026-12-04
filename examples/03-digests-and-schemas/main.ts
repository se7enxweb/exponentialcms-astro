// Digests: an unchanged entry is not parsed or stored again; any changed field (even with the same modified time) is.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader, type LoaderContext } from '@exponentialcms/astro';
import { articles, childrenPage, fakeAstro } from '../_mock/astro.js';
import { mockSite, show } from '../_mock/site.js';

const tree = articles(2);
const site = mockSite({
  operations: {
    ExponentialAstroLoader: (req) => ({ data: childrenPage(tree, Number(req.variables?.['first']), req.variables?.['after'] as string | undefined) }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });
const loader = exponentialLoader({ client, parentId: 556, selection: 'name url' });

// a collection schema stand-in: refuse an entry without a name, keep only what the site uses
const astro = fakeAstro({
  validate: (data) => {
    if (typeof data['name'] !== 'string') throw new Error('name is required');
    return { name: data['name'], url: data['url'] };
  },
});
await loader.load(astro.context);
assert.equal(astro.parsed, 2);
assert.deepEqual(astro.entries.get('860')?.data, { name: 'Article 1', url: '/fitness/article-1' });

// nothing changed: nothing is parsed again
await loader.load(astro.context);
assert.equal(astro.parsed, 2);

// a new URL alias, same modified time: a change
const first = tree[0];
assert.ok(first);
first['url'] = '/fitness/the-first-article';
await loader.load(astro.context);
show('parsed', astro.parsed, astro.entries.get('860')?.data);
assert.equal(astro.parsed, 3);

// without generateDigest (older Astro, or a context of your own) the digest is JSON.stringify of the node
const seen: string[] = [];
const minimal: LoaderContext = {
  store: { set: (e) => void seen.push(String(e.digest)), clear: () => undefined, keys: () => [], delete: () => undefined },
  logger: { info: () => undefined, warn: () => undefined },
};
await loader.load(minimal);
assert.equal(seen[0], JSON.stringify(tree[0]));
