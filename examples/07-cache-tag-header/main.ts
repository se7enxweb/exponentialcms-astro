// cacheTagHeader(): the tags of every answer a page used, as one header for a CDN that purges by tag.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { cacheTagHeader } from '@exponentialcms/astro';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Page: () => ({ data: { node: { name: 'News' } }, cacheTags: ['ez-all', 'c58', 'l60', 'pl2'] }),
    Menu: () => ({ data: { children: { nodes: [] } }, cacheTags: ['ez-all', 'pl2', 'c58'] }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });

// in an on-demand rendered page: Astro.response.headers.set(...) for each header
const page = await client.execute('query Page { node(urlAlias: "news") { name } }');
const menu = await client.execute('query Menu { children(parentId: 2) { nodes { name } } }');
const headers = cacheTagHeader([page, menu]);
show(headers);
assert.deepEqual(headers, { 'Cache-Tag': 'ez-all,c58,l60,pl2' });

// another header name (Netlify), and no answers at all
assert.deepEqual(cacheTagHeader([page], 'Netlify-Cache-Tag'), { 'Netlify-Cache-Tag': 'ez-all,c58,l60,pl2' });
assert.deepEqual(cacheTagHeader([]), {});
assert.deepEqual(cacheTagHeader([{ cacheTags: [] }]), {});
