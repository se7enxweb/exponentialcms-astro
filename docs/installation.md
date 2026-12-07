# Installation

**What this is.** How to add `@exponentialcms/astro` to an Astro project with each package manager, and which
versions work together. **When to use it.** Setting up a project.

Quick example:

```bash
npm install @exponentialcms/astro @exponentialcms/client
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/astro @exponentialcms/client` |
| pnpm | `pnpm add @exponentialcms/astro @exponentialcms/client` |
| Yarn | `yarn add @exponentialcms/astro @exponentialcms/client` |
| Bun | `bun add @exponentialcms/astro @exponentialcms/client` |
| Deno | `deno add npm:@exponentialcms/astro npm:@exponentialcms/client` |

`@exponentialcms/client` is a **peer dependency**: you install it yourself, and the package uses your copy (one
client for the loader, the endpoint and your own queries). The package has no other dependency and does not import
Astro: it works with the shapes Astro hands it.

### Before the first npm release

Install both from GitHub. Both build themselves on install (`prepare`):

```bash
npm install github:se7enxweb/exponentialcms-astro github:se7enxweb/exponentialcms-client
pnpm add github:se7enxweb/exponentialcms-astro github:se7enxweb/exponentialcms-client
yarn add @exponentialcms/astro@github:se7enxweb/exponentialcms-astro @exponentialcms/client@github:se7enxweb/exponentialcms-client
bun add github:se7enxweb/exponentialcms-astro github:se7enxweb/exponentialcms-client
```

Pin commits for reproducible builds: `github:se7enxweb/exponentialcms-astro#<commit>`.

## Versions

| | Supported | Tested in CI | Notes |
|---|---|---|---|
| Node.js | 20, 22, 24 | yes, every push | Astro 5 itself needs Node 18.17.1+ or 20.3+ |
| Astro | 5.x and later (the content layer, the components) | the components yes (compiled with `@astrojs/compiler`, rendered with Astro 5.18's container API); the loader no: the examples use stand-ins of the loader context | the loader is an object loader; Astro 4's legacy collections do not use loaders |
| `@exponentialcms/client` | 1.x | yes (a pinned commit) | the webhook body limit (`maxBodyBytes`) and raw-byte signature checks need a client from after 2026-12-04 |
| Deno, Bun | current | no | the package is plain JavaScript over the client |
| Adapters (Node, Netlify, Vercel, Cloudflare) | current | no | only the webhook endpoint runs at request time; it uses Web `Request`/`Response` only |

## Module formats

ESM (`import`) and CommonJS (`require`), both typed. Astro config files are ESM; use `import`.

## TypeScript

Astro's own `tsconfig` presets work. `import.meta.env` names are typed by your `src/env.d.ts`:

```ts
// src/env.d.ts
interface ImportMetaEnv {
  readonly EXPONENTIAL_URL: string;
  readonly EXPONENTIAL_WEBHOOK_SECRET: string;
}
```

## Checking the installation

```bash
node --input-type=module -e "import('@exponentialcms/astro').then(m => console.log(Object.keys(m)))"
# [ 'cacheTagHeader', 'exponentialLoader', 'exponentialWebhookEndpoint' ]
```
