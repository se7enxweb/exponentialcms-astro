# 08: Rebuilding a static site

**Shows:** `exponentialWebhookEndpoint()` with an `invalidate` that calls a build hook, filtered by the event.

```bash
npm run build && npm run examples -- 08
```

A fully static Astro site has no server to purge, so the webhook triggers a new build. The endpoint itself needs
on-demand rendering (`export const prerender = false`) and an adapter, or a separate small function on your host.
Never give Exponential the build hook URL directly: anybody who learns it can trigger builds, and the signature
check would be skipped.

Each build runs the content loader again; its digests keep unchanged entries from being parsed again
([03](../03-digests-and-schemas/)).
