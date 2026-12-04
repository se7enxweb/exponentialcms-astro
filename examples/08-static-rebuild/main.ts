// A static site: the webhook endpoint (deployed as a serverless function) triggers a rebuild instead of a purge.
import assert from 'node:assert/strict';
import { signWebhook, type ContentEvent } from '@exponentialcms/client';
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';
import { show } from '../_mock/site.js';

const builds: string[] = [];
// stands for the build hook of your host (Netlify, Vercel, Cloudflare Pages ...)
const buildHook = async (url: string, init: RequestInit): Promise<Response> => {
  builds.push(`${init.method ?? 'GET'} ${url}`);
  return new Response(null, { status: 200 });
};

const POST = exponentialWebhookEndpoint({
  secret: 's3cret',
  // only content the site shows: rebuild for articles and folders, ignore everything else
  invalidate: async (_tags, event: ContentEvent) => {
    if (event.event !== 'clear' && !['ng_article', 'folder'].includes(event.classIdentifier ?? '')) return;
    const response = await buildHook('https://api.netlify.com/build_hooks/abc', { method: 'POST' });
    if (!response.ok) throw new Error(`build hook ${response.status}`); // a 500: Exponential retries the delivery
  },
});

async function send(event: Partial<ContentEvent>, delivery: string): Promise<number> {
  const body = JSON.stringify({ data: { contentEvent: { id: delivery, time: 't', event: 'publish', ...event } }, extensions: {} });
  const ts = String(Math.floor(Date.now() / 1000));
  const response = await POST({ request: new Request('https://www.example.com/api/rebuild', { method: 'POST', body, headers: { 'X-Exponential-Timestamp': ts, 'X-Exponential-Signature': await signWebhook('s3cret', ts, body), 'X-Exponential-Delivery': delivery } }) });
  return response.status;
}

assert.equal(await send({ objectId: 312, classIdentifier: 'ng_article' }, 'd1'), 204);
assert.equal(await send({ objectId: 99, classIdentifier: 'user' }, 'd2'), 204);
assert.equal(await send({ event: 'clear' }, 'd3'), 204);
show(builds);
assert.equal(builds.length, 2);
