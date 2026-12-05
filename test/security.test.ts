import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appSecurity } from '../src/index.js';

test('appSecurity: the app address becomes the only allowed domain, with an explicit port', () => {
  assert.deepEqual(appSecurity('https://www.example.com/some/path?q=1'), { allowedDomains: [{ protocol: 'https', hostname: 'www.example.com', port: '443' }] });
  assert.deepEqual(appSecurity('http://127.0.0.1:4321'), { allowedDomains: [{ protocol: 'http', hostname: '127.0.0.1', port: '4321' }] });
  assert.deepEqual(appSecurity(new URL('http://Example.COM')), { allowedDomains: [{ protocol: 'http', hostname: 'example.com', port: '80' }] });
});

test('appSecurity: no address keeps Astro defaults', () => {
  assert.deepEqual(appSecurity(undefined), {});
  assert.deepEqual(appSecurity(null), {});
  assert.deepEqual(appSecurity(''), {});
});

test('appSecurity: refuses what is not an http(s) address of its own', () => {
  assert.throws(() => appSecurity('not a url'), TypeError);
  assert.throws(() => appSecurity('ftp://example.com'), TypeError);
  assert.throws(() => appSecurity('https://user:pass@example.com'), TypeError);
});
