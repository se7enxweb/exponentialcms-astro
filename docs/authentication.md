# Authentication

**What this is.** Which credentials each part of `@exponentialcms/astro` uses and how to configure them. The package
has no authentication of its own: the loader uses the client you pass, and the endpoint uses the webhook secret.
**When to use it.** Reading restricted content at build time, or setting up the webhook.

Quick example, a loader that reads with a key (build machine only):

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';

const cms = createClient({ url: import.meta.env.EXPONENTIAL_URL, auth: apiKey(import.meta.env.EXPONENTIAL_API_KEY) });
const loader = exponentialLoader({ client: cms, parentId: 556, selection: 'name url' });
```

## The loader

The loader sends its query through `options.client`, so whatever the client is configured with applies:

| Client `auth` | The collection contains |
|---|---|
| `anonymous()` (default) | what the role *Anonymous* may read: exactly what visitors may see. **Recommended for public sites.** |
| `apiKey(key)` with `graphql:read` | what the key's owner may read. Use an owner whose policies match the audience of the site. |
| `bearerToken(token)` | what that user may read; rarely useful at build time |

A key reading more than visitors may see puts that content into a public build. Give a build key's owner only the
read policies of the site's audience.

Keys belong in the build environment (`EXPONENTIAL_API_KEY`, no `PUBLIC_` prefix). Astro inlines only `PUBLIC_*`
variables into client code, and a collection's data is rendered into pages, never the key.

The code generator and introspection need a key too; see `@exponentialcms/codegen`.

## The webhook endpoint

The endpoint authenticates the **sender**: every request must carry a valid `X-Exponential-Signature` (HMAC-SHA-256
with the end point's secret) and a fresh `X-Exponential-Timestamp`. Requests without them get 401. The secret is
shown once by `exp:graphql:webhooks --add ... --apply`; keep it in the server environment as
`EXPONENTIAL_WEBHOOK_SECRET`.

| Answer | Cause |
|---|---|
| 401 `missing` | no signature or timestamp header (or an empty secret) |
| 401 `stale_timestamp` | the timestamp is more than `toleranceSeconds` (300) from the server's clock |
| 401 `bad_signature` | another secret, or a body changed on the way (a proxy that re-encodes JSON) |

## On-demand pages

Pages that query the CMS per request use the client like any server: anonymous for public pages, the visitor's
OAuth token for personal pages (never cached publicly). See the client's `docs/authentication.md`.
