// The content loader: the articles below a node become the entries of a collection.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader, type AstroLoader } from '@exponentialcms/astro';
import { articles, childrenPage, fakeAstro } from '../_mock/astro.js';
import { mockSite, show } from '../_mock/site.js';

const tree = articles(3);
const site = mockSite({
  operations: {
    // the loader's own query is named ExponentialAstroLoader
    ExponentialAstroLoader: (req) => ({ data: childrenPage(tree, Number(req.variables?.['first']), req.variables?.['after'] as string | undefined) }),
  },
});
const client = createClient({ url: 'https://cms.example.com', siteaccess: 'site', fetch: site.fetch });

// what src/content.config.ts would hand defineCollection({ loader })
const loader: AstroLoader = exponentialLoader({ client, parentId: 556, classes: ['ng_article'], depth: 3, selection: 'name url' });
assert.equal(loader.name, 'exponential');

// what Astro does at build time (or on `astro dev` start): call load() with its context
const astro = fakeAstro();
await loader.load(astro.context);

show([...astro.entries.values()].map((e) => `${e.id}: ${String(e.data['name'])}`));
assert.deepEqual([...astro.entries.keys()], ['860', '861', '862']);              // the node id is the entry id
assert.equal(astro.entries.get('860')?.data['url'], '/fitness/article-1');
assert.deepEqual(Object.keys(astro.entries.get('860')?.data ?? {}).sort(), ['id', 'location', 'modified', 'name', 'remoteId', 'url']);
assert.match(astro.logs.at(-1)?.message ?? '', /3 entries below node 556/);

// the variables the loader sent
const sent = site.requests[0]?.variables;
assert.deepEqual(sent, { parentId: 556, depth: 3, first: 100, classes: ['ng_article'] });
