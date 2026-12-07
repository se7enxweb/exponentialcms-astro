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
| a huge webhook body | 413 above `maxBodyBytes`; the signature is checked over the raw bytes |
| markup or script in a rich text field | `RichText.astro` escapes every text and attribute (`toHtml()` of `@exponentialcms/richtext`); only your own `renderEmbed` / `renderCustom` HTML is inserted as it is: escape it with `escapeHtml` |
| a `javascript:` or `data:` address in content | rich text links keep a safe scheme only; `ExpImage.astro` renders no image for an unsafe address |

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
- **Tag responses with `applyCacheTagHeaders()`** when a page may be private: it never tags a private, `no-store`
  or cookie-setting response. `cacheTagHeader()` cannot see the response, so use it for public pages only.

## The app's own address and Astro's origin check

Astro trusts the `Host` header (and `X-Forwarded-Host`, `-Proto`, `-Port` of a proxy) only when it matches
`security.allowedDomains`. Without it, the Node adapter builds every request URL as `http://localhost:<port>`:
`Astro.url` never names your site, and Astro's origin check (`security.checkOrigin`, on by default) refuses a POST
whose `Origin` is your real address unless it also carries `Sec-Fetch-Site: same-origin`. Browsers send that header,
so forms work; a client that sends only `Origin` gets `403 Cross-site POST form submissions are forbidden` before
any route runs. `appSecurity()` allows exactly your public address and nothing else:

```ts
import { appSecurity } from '@exponentialcms/astro';

// astro.config.mjs: defineConfig({ security: appSecurity(process.env.APP_URL), ... })
const security = appSecurity('https://www.example.com');
console.log(security); // { allowedDomains: [{ protocol: 'https', hostname: 'www.example.com', port: '443' }] }
```

Astro writes these settings into the build, so `APP_URL` must be set when `npm run build` runs. A POST from another
origin is still refused; never turn `checkOrigin` off to make a client pass.

## Reporting

Report vulnerabilities privately to the maintainers (info@se7enx.com), not in a public issue.
