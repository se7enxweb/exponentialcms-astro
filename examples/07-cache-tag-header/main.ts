// cacheTagHeader() and applyCacheTagHeaders(): the tags of every answer a page used, in the header of the CDN.
import assert from 'node:assert/strict';
import { CacheTagOverflowError, createClient } from '@exponentialcms/client';
import { applyCacheTagHeaders, cacheTagHeader } from '@exponentialcms/astro';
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

// Fastly wants spaces; a prefix for several sites in one CDN zone; a tag that is not a plain name is left out
assert.deepEqual(cacheTagHeader([page, { cacheTags: ['bad tag'] }], { cdn: 'fastly', prefix: 'blog-' }), { 'Surrogate-Key': 'blog-ez-all blog-c58 blog-l60 blog-pl2' });
assert.deepEqual(cacheTagHeader([page], 'Surrogate-Key'), { 'Surrogate-Key': 'ez-all c58 l60 pl2' });
// never a cut header
assert.throws(() => cacheTagHeader([{ cacheTags: Array.from({ length: 4000 }, (_, i) => `c${i}`) }]), CacheTagOverflowError);

// on the response itself: tagged when public, untouched when private or failed
const open = new Headers({ 'Cache-Control': 'public, s-maxage=300' });
assert.equal(applyCacheTagHeaders(open, [page, menu], { cdn: 'cloudflare' }), 'tagged');
assert.equal(open.get('Cache-Tag'), 'ez-all,c58,l60,pl2');
const preview = new Headers({ 'Cache-Control': 'public, s-maxage=300', 'Set-Cookie': 'exp_preview=token' });
assert.equal(applyCacheTagHeaders(preview, [page], { cdn: 'cloudflare' }), 'private');
assert.equal(preview.get('Cache-Control'), 'private, no-store');
assert.equal(applyCacheTagHeaders(new Headers(), [page], { status: 404 }), 'skipped');
