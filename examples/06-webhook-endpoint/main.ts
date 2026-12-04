// The webhook endpoint of an Astro site with on-demand rendering: verify, de-duplicate, purge by tag.
import assert from 'node:assert/strict';
import { signWebhook } from '@exponentialcms/client';
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
import { show } from '../_mock/site.js';

const secret = 'the-signing-secret';
const purged: string[][] = [];
// src/pages/api/revalidate.ts: export const prerender = false; export const POST = exponentialWebhookEndpoint({...})
const POST = exponentialWebhookEndpoint({ secret, invalidate: (tags) => void purged.push(tags) });

async function delivery(id: string, event: Record<string, unknown>): Promise<Request> {
  const body = JSON.stringify({ data: { contentEvent: { id: `e-${id}`, time: new Date().toISOString(), ...event } }, extensions: { schema: 'exp-graphql-webhook/1', webhook: 'astro', delivery: id, attempt: 1 } });
  const ts = String(Math.floor(Date.now() / 1000));
  return new Request('https://www.example.com/api/revalidate', {
    method: 'POST',
    body,
    headers: { 'X-Exponential-Timestamp': ts, 'X-Exponential-Signature': await signWebhook(secret, ts, body), 'X-Exponential-Delivery': id },
  });
}

// Astro calls the handler with its APIContext; the endpoint reads only `request`
const published = await POST({ request: await delivery('d1', { event: 'publish', objectId: 312, nodeIds: [868], parentNodeIds: [556] }) });
assert.equal(published.status, 204);
assert.deepEqual(purged[0], ['c312', 'l868', 'pl556', 'l556', 'p556', 'dq']);

const again = await POST({ request: await delivery('d1', { event: 'publish', objectId: 312 }) });
assert.equal(again.status, 200, 'a repeated delivery');

const forged = await POST({ request: new Request('https://www.example.com/api/revalidate', { method: 'POST', body: '{}' }) });
assert.equal(forged.status, 401);
assert.equal(await forged.text(), 'missing');

const get = await POST({ request: new Request('https://www.example.com/api/revalidate') });
assert.equal(get.status, 405);
show(purged);
