import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CacheTagOverflowError, ExponentialGraphQLError, signWebhook } from '@exponentialcms/client';
import { applyCacheTagHeaders, cacheTagHeader, exponentialLoader, exponentialWebhookEndpoint, type LoaderContext } from '../src/index.js';

function store(): LoaderContext['store'] & { entries: Map<string, unknown> } {
  const entries = new Map<string, unknown>([['999', { stale: true }]]);
  return {
    entries,
    set: (e) => void entries.set(e.id, e),
    clear: () => entries.clear(),
    keys: () => entries.keys(),
    delete: (id) => void entries.delete(id),
    get: (id) => entries.get(id) as { digest?: string } | undefined,
  };
}

test('the loader reads every page and removes entries that are gone', async () => {
  const calls: Record<string, unknown>[] = [];
  const pages = [
    { children: { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [{ id: 1, remoteId: 'r1', modified: 'm1', location: { id: 11 }, name: 'A' }] } },
    { children: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ id: 2, remoteId: 'r2', modified: 'm2', location: { id: 12 }, name: 'B' }] } },
  ];
  const client = { request: async <T>(query: string, variables?: Record<string, unknown>) => (calls.push({ query, ...variables }), pages.shift() as T) };
  const s = store();
  const logs: string[] = [];
  await exponentialLoader({ client, parentId: 2, classes: ['ng_article'], depth: 2, selection: 'name', pageSize: 1 }).load({ store: s, logger: { info: (m) => void logs.push(m), warn: () => undefined } });
  assert.deepEqual([...s.entries.keys()].sort(), ['11', '12']);
  assert.deepEqual(s.entries.get('11'), { id: '11', data: { id: 1, remoteId: 'r1', modified: 'm1', location: { id: 11 }, name: 'A' }, digest: JSON.stringify({ id: 1, remoteId: 'r1', modified: 'm1', location: { id: 11 }, name: 'A' }) });
  assert.equal(calls[1]?.['after'], 'c1');
  assert.deepEqual(calls[0]?.['classes'], ['ng_article']);
  assert.match(String(calls[0]?.['query']), /nodes \{ id remoteId modified location \{ id \} name \}/);
  assert.match(logs[0] ?? '', /2 entries/);
  assert.throws(() => exponentialLoader({ client, parentId: 1, selection: 'name }' }), TypeError);
  assert.throws(() => exponentialLoader({ client, parentId: 1, selection: 'name # x' }), TypeError);
});

test('the webhook endpoint and the tag header', async () => {
  const dropped: string[] = [];
  const post = exponentialWebhookEndpoint({ secret: 's', invalidate: (tags) => void dropped.push(...tags) });
  const body = JSON.stringify({ data: { contentEvent: { id: '1', time: 't', event: 'clear' } }, extensions: {} });
  const ts = String(Math.floor(Date.now() / 1000));
  const response = await post({ request: new Request('https://x', { method: 'POST', body, headers: { 'X-Exponential-Timestamp': ts, 'X-Exponential-Signature': await signWebhook('s', ts, body) } }) });
  assert.equal(response.status, 204);
  assert.deepEqual(dropped, ['ez-all']);
  assert.deepEqual(cacheTagHeader([{ cacheTags: ['ez-all', 'c1'] }, { cacheTags: ['c1', 'l2'] }]), { 'Cache-Tag': 'ez-all,c1,l2' });
});

test('an unchanged entry is not parsed again, a changed one is, though modified stayed', async () => {
  const node = (alias: string) => ({ id: 1, remoteId: 'r1', modified: 'm1', location: { id: 11 }, url: alias });
  const answers = [node('/a'), node('/a'), node('/b')];
  const client = { request: async <T>() => ({ children: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [answers.shift()] } }) as T };
  const s = store();
  let parsed = 0;
  const context: LoaderContext = { store: s, logger: { info: () => undefined, warn: () => undefined },
    parseData: async ({ data }) => (parsed++, data), generateDigest: (data) => JSON.stringify(data) };
  const loader = exponentialLoader({ client, parentId: 2, selection: 'url' });
  await loader.load(context);
  await loader.load(context);
  assert.equal(parsed, 1, 'the same fields: not parsed again');
  await loader.load(context);
  assert.equal(parsed, 2, 'a new URL alias with the same modified time');
  assert.equal((s.entries.get('11') as { data: { url: string } }).data.url, '/b');
});

test('a walk that does not reach the end throws and deletes nothing', async () => {
  const page = (cursor: string | null) => ({ children: { pageInfo: { hasNextPage: true, endCursor: cursor }, nodes: [{ id: 1, remoteId: 'r', modified: 'm', location: { id: 11 } }] } });
  for (const [name, pages, maxPages] of [
    ['a repeated cursor', () => page('same'), undefined],
    ['no cursor', () => page(null), undefined],
    ['the page cap', (() => { let n = 0; return () => page(`c${n++}`); })(), 3],
  ] as const) {
    let calls = 0;
    const client = { request: async <T>() => (calls++, pages()) as T };
    const s = store();
    const options = { client, parentId: 2, selection: 'name', ...(maxPages ? { maxPages } : {}) };
    await assert.rejects(exponentialLoader(options).load({ store: s, logger: { info: () => undefined, warn: () => undefined } }), name);
    assert.ok(s.entries.has('999'), `${name}: the stale entry is kept`);
    assert.ok(calls <= 3, `${name}: ${calls} requests`);
  }
});

test('a selection with $ is kept as written, a content without a location is left out', async () => {
  const calls: string[] = [];
  const client = { request: async <T>(query: string) => (calls.push(query), { children: { pageInfo: { hasNextPage: false, endCursor: null },
    nodes: [{ id: 5, remoteId: 'r', modified: 'm', location: null }, { id: 6, remoteId: 'r', modified: 'm', location: { id: 16 } }] } }) as T };
  const s = store();
  const warnings: string[] = [];
  await exponentialLoader({ client, parentId: 2, selection: "name(x: \"$&$'\")" }).load({ store: s, logger: { info: () => undefined, warn: (m) => void warnings.push(m) } });
  assert.match(calls[0] ?? '', /name\(x: "\$&\$'"\)/);
  assert.deepEqual([...s.entries.keys()], ['16']);
  assert.match(warnings[0] ?? '', /content 5 has no location/);
});

test('the tag header follows the CDN: separator, prefix, character check, length limit', () => {
  const results = [{ cacheTags: ['ez-all', 'c1'] }, { cacheTags: ['c1', 'l2', 'bad tag'] }];
  assert.deepEqual(cacheTagHeader(results), { 'Cache-Tag': 'ez-all,c1,l2' });
  // Fastly's Surrogate-Key is space-separated, by name (as before) and by cdn
  assert.deepEqual(cacheTagHeader(results, 'Surrogate-Key'), { 'Surrogate-Key': 'ez-all c1 l2' });
  assert.deepEqual(cacheTagHeader(results, { cdn: 'fastly', prefix: 'blog-' }), { 'Surrogate-Key': 'blog-ez-all blog-c1 blog-l2' });
  assert.deepEqual(cacheTagHeader(results, { cdn: 'netlify', name: 'X-Tags' }), { 'X-Tags': 'ez-all,c1,l2' });
  assert.deepEqual(cacheTagHeader([{ cacheTags: [] }]), {});
  assert.throws(() => cacheTagHeader(results, { prefix: 'a b' }), TypeError);
  const many = [{ cacheTags: Array.from({ length: 4000 }, (_, i) => `c${i}`) }];
  assert.throws(() => cacheTagHeader(many), CacheTagOverflowError);
});

test('applyCacheTagHeaders never tags a private, cookie-setting or failed response', () => {
  const results = [{ cacheTags: ['c1', 'l2'] }];
  const open = new Headers({ 'Cache-Control': 'public, s-maxage=300' });
  assert.equal(applyCacheTagHeaders(open, results, { cdn: 'cloudflare' }), 'tagged');
  assert.equal(open.get('Cache-Tag'), 'c1,l2');
  const draft = new Headers({ 'Cache-Control': 'public, s-maxage=300', 'Set-Cookie': 'exp_preview=x' });
  assert.equal(applyCacheTagHeaders(draft, results, { cdn: 'cloudflare' }), 'private');
  assert.equal(draft.get('Cache-Tag'), null);
  assert.equal(draft.get('Vary'), 'Cookie');
  const personal = new Headers({ 'Cache-Control': 'private' });
  assert.equal(applyCacheTagHeaders(personal, results), 'private');
  assert.equal(applyCacheTagHeaders(new Headers(), results, { status: 404 }), 'skipped');
});

test('the loader passes its signal to every request, and an abort deletes nothing', async () => {
  const controller = new AbortController();
  const seen: (AbortSignal | undefined)[] = [];
  const client = {
    request: async <T>(_q: string, _v?: Record<string, unknown>, o?: { signal?: AbortSignal }) => {
      seen.push(o?.signal);
      controller.abort();
      return { children: { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [] } } as T;
    },
  };
  const s = store();
  await assert.rejects(exponentialLoader({ client, parentId: 2, selection: 'name', signal: controller.signal }).load({ store: s, logger: { info: () => undefined, warn: () => undefined } }));
  assert.equal(seen[0], controller.signal);
  assert.equal(seen.length, 1, 'no request after the abort');
  assert.ok(s.entries.has('999'), 'nothing deleted');
});

test('a page refused as too complex is asked again with half the size', async () => {
  const sizes: number[] = [];
  const warnings: string[] = [];
  const client = {
    request: async <T>(_q: string, v?: Record<string, unknown>) => {
      const first = Number(v?.['first']);
      sizes.push(first);
      if (first > 25) throw new ExponentialGraphQLError([{ message: 'The query has a complexity of 4002; at most 1000 is allowed.', extensions: { code: 'COMPLEXITY_LIMIT' } }], null);
      return { children: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ id: 1, remoteId: 'r', modified: 'm', location: { id: 11 } }] } } as T;
    },
  };
  const s = store();
  await exponentialLoader({ client, parentId: 2, selection: 'name' }).load({ store: s, logger: { info: () => undefined, warn: (m) => void warnings.push(m) } });
  assert.deepEqual(sizes, [100, 50, 25]);
  assert.equal(warnings.length, 2);
  assert.deepEqual([...s.entries.keys()], ['11']);
  // other errors are not retried
  const failing = { request: async <T>(): Promise<T> => { throw new ExponentialGraphQLError([{ message: 'no', extensions: { code: 'FORBIDDEN' } }], null); } };
  await assert.rejects(exponentialLoader({ client: failing, parentId: 2, selection: 'name' }).load({ store: store(), logger: { info: () => undefined, warn: () => undefined } }));
});
