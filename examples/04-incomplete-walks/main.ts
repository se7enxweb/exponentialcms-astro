// A walk that does not reach the end throws, and deletes nothing.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';
import { fakeAstro } from '../_mock/astro.js';
import { mockSite, show } from '../_mock/site.js';

const node = (id: number) => ({ id, remoteId: `r${id}`, modified: 'm', location: { id: id + 500 }, name: `N${id}` });
type Answer = { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ReturnType<typeof node>[] };

async function run(answer: (call: number) => Answer, maxPages?: number): Promise<{ error: Error; kept: boolean }> {
  let call = 0;
  const site = mockSite({ operations: { ExponentialAstroLoader: () => ({ data: { children: answer(call++) } }) } });
  const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });
  const astro = fakeAstro({ seed: [{ id: '999', data: { name: 'from the last build' } }] });
  const loader = exponentialLoader({ client, parentId: 2, selection: 'name', ...(maxPages ? { maxPages } : {}) });
  const error = await loader.load(astro.context).then(() => assert.fail('expected a failure'), (e: unknown) => e as Error);
  return { error, kept: astro.entries.has('999') };
}

const repeated = await run(() => ({ pageInfo: { hasNextPage: true, endCursor: 'same' }, nodes: [node(1)] }));
assert.match(repeated.error.message, /repeated the cursor same/);
assert.equal(repeated.kept, true);

const missing = await run(() => ({ pageInfo: { hasNextPage: true, endCursor: null }, nodes: [node(1)] }));
assert.match(missing.error.message, /no cursor/);
assert.equal(missing.kept, true);

const capped = await run((call) => ({ pageInfo: { hasNextPage: true, endCursor: `c${call}` }, nodes: [node(call)] }), 3);
show(capped.error.message);
assert.match(capped.error.message, /more than 3 pages below node 2/);
assert.equal(capped.kept, true);

// a failing request is thrown as the client's error (here: the API is off), and nothing is deleted either
const off = mockSite({ operations: { ExponentialAstroLoader: () => ({ status: 404, errors: [{ message: 'off', extensions: { code: 'DISABLED' } }] }) } });
const astro = fakeAstro({ seed: [{ id: '999', data: {} }] });
await assert.rejects(exponentialLoader({ client: createClient({ url: 'https://cms.example.com', fetch: off.fetch, retry: false }), parentId: 2, selection: 'name' }).load(astro.context), { name: 'ExponentialGraphQLError' });
assert.equal(astro.entries.has('999'), true);
