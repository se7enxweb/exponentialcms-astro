// What a selection may hold, the classes/depth/language options, and content without a location.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader, type ExponentialLoaderOptions } from '@exponentialcms/astro';
import { fakeAstro } from '../_mock/astro.js';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    ExponentialAstroLoader: () => ({
      data: {
        children: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [
            { id: 5, remoteId: 'r5', modified: 'm', location: null, name: 'No location (not readable here)' },
            { id: 6, remoteId: 'r6', modified: 'm', location: { id: 16 }, name: 'Kept' },
          ],
        },
      },
    }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });

// inline fragments, arguments and aliases are fine; the selection is pasted into the query as written
const options: ExponentialLoaderOptions = {
  client,
  parentId: 556,
  classes: ['ng_article', 'ng_news'],
  depth: 2,
  language: 'ger-DE',
  selection: 'name teaser: intro { text } ... on ng_article { title image { alt variations(aliases: ["small"]) { url } } }',
};
const astro = fakeAstro();
await exponentialLoader(options).load(astro.context);
assert.deepEqual([...astro.entries.keys()], ['16']);
assert.match(astro.logs.find((l) => l.level === 'warn')?.message ?? '', /content 5 has no location, left out/);
assert.deepEqual(site.requests[0]?.variables, { parentId: 556, depth: 2, first: 100, classes: ['ng_article', 'ng_news'], language: 'ger-DE' });
assert.match(site.requests[0]?.query ?? '', /nodes \{ id remoteId modified location \{ id \} name teaser: intro/);

// refused at once (a TypeError when the loader is made, before any request)
assert.throws(() => exponentialLoader({ client, parentId: 1, selection: 'name }' }), /unbalanced braces/);
assert.throws(() => exponentialLoader({ client, parentId: 1, selection: 'name # the title' }), /comment or a block string/);
assert.throws(() => exponentialLoader({ client, parentId: 1, selection: 'body(format: """x""")' }), /comment or a block string/);

// $ in a selection is kept as written (no replacement patterns)
await exponentialLoader({ client, parentId: 1, selection: 'name(x: "$&")' }).load(fakeAstro().context);
assert.match(site.requests[1]?.query ?? '', /name\(x: "\$&"\)/);
show('ok');
