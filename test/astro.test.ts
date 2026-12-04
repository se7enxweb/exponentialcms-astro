import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signWebhook } from '@exponentialcms/client';
import { cacheTagHeader, exponentialLoader, exponentialWebhookEndpoint, type LoaderContext } from '../src/index.js';

function store(): LoaderContext['store'] & { entries: Map<string, unknown> } {
  const entries = new Map<string, unknown>([['999', { stale: true }]]);
  return {
    entries,
    set: (e) => void entries.set(e.id, e),
    clear: () => entries.clear(),
    keys: () => entries.keys(),
    delete: (id) => void entries.delete(id),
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
  assert.deepEqual(s.entries.get('11'), { id: '11', data: { id: 1, remoteId: 'r1', modified: 'm1', location: { id: 11 }, name: 'A' }, digest: 'm1' });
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
