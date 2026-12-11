# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Added: `RichText.astro` and `ExpImage.astro` (`@exponentialcms/astro/RichText.astro`,
  `@exponentialcms/astro/ExpImage.astro`), the Astro counterparts of `RichText` and `ExpImage` of the React and Vue
  packages: a rich text field rendered by `toHtml()` of `@exponentialcms/richtext` (every text and attribute escaped,
  safe link addresses only, `links` and `resolveLink` for links into the site, `headingOffset`, an optional wrapping
  element), and an `<img>` of an image alias with width, height, `srcset`/`sizes`, `loading="lazy"` and
  `decoding="async"`. Unit tests compile both with `@astrojs/compiler` and render them with Astro's container API.
- Added: `@exponentialcms/astro/components` with `richTextHtml()` and `expImageAttributes()`, what the two components
  render, as functions; `docs/components.md` and example 09.
- Updated: peer dependencies: `astro` 5 or later, and `@exponentialcms/richtext` ^1.0.0 (optional, only for the
  components).
- Updated: the README follows the SDK's README standard (install, quick start, API reference, configuration, errors,
  runtime compatibility with what CI really tests, security, related packages); the API reference covers both entry
  points.
- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).
- Added: `appSecurity(appUrl)`, the `security.allowedDomains` of astro.config for the app's public address. Without
  it the Node adapter builds every request URL as `http://localhost:<port>`, and Astro's origin check refuses a
  same-origin POST that carries only `Origin` (no `Sec-Fetch-Site`).
- Updated: `cacheTagHeader()` follows the CDN's rules through the client's `cdnCacheTagHeaders()`: spaces for Fastly's
  `Surrogate-Key`, a `prefix`, tags that are not plain names left out, and `CacheTagOverflowError` instead of a header
  the CDN reads only in part. The header name argument still works.
- Added: `applyCacheTagHeaders()`, which tags `Astro.response.headers` and never tags a private, `no-store`,
  cookie-setting or non-2xx response.
- Updated: the content loader takes a `signal` that cancels the walk, and asks a page the server refuses as too
  complex (`COMPLEXITY_LIMIT`) again with half the page size.
- Updated: the client development dependency is current `main`: the webhook endpoint reads at most `maxBodyBytes`
  and verifies the signature over the raw bytes.
- Updated: documentation: a guide per topic, deep dives on the content loader and the webhook endpoint, an API
  reference generated from TSDoc with an example for every export, and 8 runnable examples against a mock site;
  CI type-checks every code block of the documentation and runs the examples.
- Added: `exponentialLoader()` (Astro content layer), `exponentialWebhookEndpoint()`, `cacheTagHeader()`.
