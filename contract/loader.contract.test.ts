/** The loader against a real Exponential: EXPONENTIAL_CONTRACT_URL (a demo or test site, never production). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '../src/index.js';

const url = process.env['EXPONENTIAL_CONTRACT_URL'];

test('the loader reads the children of the root of the siteaccess', { skip: url ? false : 'EXPONENTIAL_CONTRACT_URL is not set' }, async () => {
  const client = createClient({ url: url ?? '' });
  const root = await client.request<{ siteaccess: { rootNodeId: number } }>('{ siteaccess { rootNodeId } }');
  const ids: string[] = [];
  await exponentialLoader({ client, parentId: root.siteaccess.rootNodeId, selection: 'name', pageSize: 5 }).load({
    store: { set: (e) => void ids.push(e.id), clear: () => undefined, keys: () => [], delete: () => undefined },
    logger: { info: () => undefined, warn: () => undefined },
  });
  assert.ok(ids.length > 0, 'the root has children');
});
