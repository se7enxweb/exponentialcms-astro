# 06: The webhook endpoint

**Shows:** `exponentialWebhookEndpoint()`.

```bash
npm run build && npm run examples -- 06
```

```ts
// src/pages/api/revalidate.ts
import { exponentialWebhookEndpoint } from '@exponentialcms/astro';

export const prerender = false; // the endpoint must run per request
export const POST = exponentialWebhookEndpoint({
  secret: import.meta.env.EXPONENTIAL_WEBHOOK_SECRET,
  invalidate: (tags) => purgeTags(tags),
});
```

It is the client's `createWebhookReceiver()` wrapped as an Astro handler; the answers are the receiver's:

| Status | When |
|---|---|
| 204 | verified, new delivery, `invalidate(tags)` done |
| 200 `duplicate` | a delivery id seen before by this server process |
| 400 | not JSON, or no `data.contentEvent` |
| 401 `missing` / `stale_timestamp` / `bad_signature` | the signature check failed |
| 405 | not `POST` |
| 500 | `invalidate` threw: Exponential retries the delivery later |

Any option of the client's `WebhookReceiverOptions` works (`tagPrefix`, `toleranceSeconds`, `rememberDeliveries`,
`onEvent`, and `maxBodyBytes` with a current client).
