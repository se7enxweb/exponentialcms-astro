# Maintainer guide

**What this is.** How `@exponentialcms/astro` is built, tested, documented and released, and how to extend it.
**When to use it.** Before a pull request, and before a release.

Quick example, the full local check that CI runs:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples && npm pack --dry-run
```

## Architecture

```text
src/
  index.ts      the public API (6 exports)
  loader.ts     exponentialLoader, LoaderContext, ExponentialLoaderOptions, AstroLoader
  endpoint.ts   exponentialWebhookEndpoint (the client's receiver as an Astro handler), cacheTagHeader and
                applyCacheTagHeaders (on the client's cdnCacheTagHeaders and applyCacheTags)
test/           unit tests (node:test) with fake clients and stores
contract/       the loader against a real demo site (EXPONENTIAL_CONTRACT_URL)
examples/       runnable examples; _mock/ holds the mock site and the Astro stand-ins
scripts/        build, tests, docs and examples tooling; doc-shims.d.ts declares the Astro APIs the docs use
docs/           these documents; api-reference.md is generated
```

Design rules:

- **No import of Astro.** `LoaderContext` is structural, so the package works with every Astro 5 release and in
  tests without Astro. Keep it that way: depend on shapes, not on `astro`.
- **The client is a peer.** One client per site, configured by the user; the package never creates one.
- **An incomplete walk never deletes.** Any change to the loop must keep "throw before the delete pass".
- **The selection is inserted literally** (a function replacement), so `$` patterns cannot rewrite the query.

## Build and scripts

| Script | Does |
|---|---|
| `npm run build` | ESM and CommonJS builds into `dist/` |
| `npm run typecheck`, `npm run lint` | tsc and ESLint (strict) |
| `npm test` | unit tests |
| `npm run test:contract` | the contract test (needs `EXPONENTIAL_CONTRACT_URL`) |
| `npm run docs:api` | regenerates `docs/api-reference.md` from TSDoc |
| `npm run docs:check` | fails on a stale API reference, an export without an `@example`, or an unclosed fence in one; type-checks every TypeScript block of README, docs and example READMEs against the built package (`astro` blocks are counted, not compiled) |
| `npm run examples` | compiles and runs every example against the mock |

Run builds niced on a shared host: `nice -n 15 npm run build`.

## CI

`.github/workflows/ci.yml` runs on Node 20, 22 and 24: lint, typecheck, test, build, docs:check, examples, pack.
`live.yml` (maintained separately) runs against a live Exponential 6 site daily.

## Adding things

**A loader option.** Add it to `ExponentialLoaderOptions` with TSDoc and its default; pass it as a variable (never by
editing the query text with user input); test it in `test/astro.test.ts`; document it in
[configuration.md](configuration.md) and [content-loader.md](content-loader.md); show it in an example.

**A field the loader always reads.** It changes every entry's data and digest (every entry is parsed again once) and
can clash with users' selections: treat it as a minor change at least, and say so in the changelog.

**A new datatype or field of the server.** Nothing to do here: the selection is the user's. Types of fields belong to
`@exponentialcms/codegen`, value formats to `@exponentialcms/datatypes`.

**An Astro API change.** Update `LoaderContext` only by adding optional members; update `scripts/doc-shims.d.ts` so
the docs keep compiling, and the stand-ins in `examples/_mock/astro.ts`.

## Regenerating from the schema

The package has no generated code. When the server's list arguments change (`children`), update the query in
`src/loader.ts`, the contract test, and [content-loader.md](content-loader.md#the-query).

## Release checklist

A published version is permanent: never moved, replaced or withdrawn; a mistake is fixed by the next version.

1. Choose the version by [upgrading.md](upgrading.md); check existing tags (`git tag -l 'v*' --sort=version:refname`)
   and `npm view @exponentialcms/astro versions`.
2. Bump `package.json` and the `CHANGELOG.md` heading in one commit.
3. Full check on a clean checkout; CI green on `main`.
4. `npm pack` and inspect: `dist/`, `src/`, `docs/`, README, LICENSE, CHANGELOG.
5. A maintainer tags `v<version>`, publishes, and creates the GitHub release.
6. Raise the peer range of `@exponentialcms/client` only when the package needs a newer client.
