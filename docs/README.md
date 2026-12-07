# Documentation of @exponentialcms/astro

**What this is.** The map of every page about `@exponentialcms/astro`, the Astro integration for Exponential: a
content loader for Astro 5's content layer, a webhook endpoint, and a cache-tag header. **When to use it.** Start here.

Quick example:

```ts
import { defineCollection } from 'astro:content';
import { exponentialLoader } from '@exponentialcms/astro';

export const collections = {
  articles: defineCollection({ loader: exponentialLoader({ client, parentId: 556, selection: 'name url' }) }),
};
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to Exponential or Astro** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [examples 01 to 03](../examples/README.md), [glossary.md](glossary.md) |
| **an Astro developer** | [content-loader.md](content-loader.md), [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md), [webhook-endpoint.md](webhook-endpoint.md), [caching.md](caching.md), [configuration.md](configuration.md), [testing.md](testing.md) |
| **operations** (hosting, the CMS side) | [webhook-endpoint.md](webhook-endpoint.md), [security.md](security.md), [performance.md](performance.md), [troubleshooting.md](troubleshooting.md), [errors-and-retries.md](errors-and-retries.md) |
| **a maintainer** | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md) |

## All pages

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | a site from zero, step by step |
| [installation.md](installation.md) | package managers, versions, TypeScript |
| [configuration.md](configuration.md) | every option, with type, default and example |
| [content-loader.md](content-loader.md) | the loader in depth: query, entries, digests, removal, failures, limits |
| [webhook-endpoint.md](webhook-endpoint.md) | the endpoint in depth: set-up, checks, answers, recipes |
| [components.md](components.md) | `RichText.astro` and `ExpImage.astro`: rich text and image fields in a page |
| [caching.md](caching.md) | the caches of an Astro site, CDN tags, what purges what |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | static, on-demand, hybrid, adapters, edge |
| [authentication.md](authentication.md) | credentials of the loader and the endpoint |
| [errors-and-retries.md](errors-and-retries.md) | every error and answer, retries |
| [i18n.md](i18n.md) | languages and siteaccesses |
| [testing.md](testing.md) | the mock, the Astro stand-ins, contract tests |
| [security.md](security.md) | what the package protects, what you must do |
| [performance.md](performance.md) | cost of a build, rate limits, complexity |
| [troubleshooting.md](troubleshooting.md) | symptom, cause, fix |
| [faq.md](faq.md) | short answers |
| [api-reference.md](api-reference.md) | every export, generated from TSDoc |
| [exponential-background.md](exponential-background.md) | the CMS: end point, keys, siteaccesses, content model, cache tags, events, webhooks |
| [glossary.md](glossary.md) | the terms these pages use |
| [upgrading.md](upgrading.md) | versions and deprecation policy |
| [maintainers.md](maintainers.md) | architecture, build, CI, releases |

Every TypeScript block of these pages is compiled in CI. Blocks use a few ambient names (`client`, `request`,
`loaderContext`, `purgeTags`) and stand-ins of Astro's modules (`astro:content`, `astro/zod`, `import.meta.env`) from
`scripts/doc-globals.d.ts` and `scripts/doc-shims.d.ts`.
