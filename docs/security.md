# Security

**What this is.** The security model of `@exponentialcms/astro`: what may leak into a build, how the webhook is
protected, and what you must configure. **When to use it.** Before going to production, and in reviews.

Quick example, the safe defaults in one config:

```ts
import { createClient } from '@exponentialcms/client';
import { exponentialLoader } from '@exponentialcms/astro';

// anonymous: the collection holds only what visitors may read
const cms = createClient({ url: import.meta.env.EXPONENTIAL_URL, siteaccess: 'site' });
const loader = exponentialLoader({ client: cms, parentId: 556, selection: 'name url' }); // a fixed selection
```

## What the package does

| Risk | Protection |
|---|---|
| a CMS outage publishing an empty site | an incomplete walk throws and deletes nothing |
| a misbehaving server looping forever | repeated cursors and `maxPages` stop the walk |
| a selection breaking the query by accident | unbalanced braces, comments and block strings are refused |
| `$` patterns in a selection rewriting the query | the selection is inserted literally |
| forged or replayed webhooks | the client's receiver: HMAC-SHA-256 in constant time, 300 s timestamp window |
| a webhook retried by the CMS | duplicate deliveries answered 200 without running `invalidate` (per process) |
| a huge webhook body | 413 above `maxBodyBytes`, with a current client |

## Your part

- **Build credentials.** Build anonymously when you can. A key with more rights than visitors puts restricted content
  into public pages. Never prefix a key's variable with `PUBLIC_`.
- **The selection is code.** Never build it from input: the checks catch mistakes, not a crafted selection.
- **Rich text is HTML from editors.** Rendering `intro { html }` with `set:html` trusts your editors. Use
  `@exponentialcms/richtext` for an allow-listed rendering, or sanitize.
- **The webhook secret** lives only in the server environment. Rotate it on the CMS (Setup > Secrets) and the host
  together.
- **Never expose a build hook** directly as the webhook URL: anybody who learns it can trigger builds, and nothing
  checks a signature. Point the webhook at the endpoint, which calls the hook.
- **Tagged pages must be public.** `cacheTagHeader()` tags whatever you give it. Do not tag pages that depend on a
  cookie or a preview; use the client's `applyCacheTags()`, which refuses.
- **Use a current client** for the webhook body limit and raw-byte signature verification.

## Reporting

Report vulnerabilities privately to the maintainers (info@se7enx.com), not in a public issue.
