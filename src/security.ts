/**
 * The `security` settings of astro.config for an app at a known public address (APP_URL).
 *
 * Astro trusts the Host header (and X-Forwarded-Host, -Proto, -Port) only when it matches `security.allowedDomains`.
 * Without that list the Node adapter builds every request URL as `http://localhost:<port>`, so `Astro.url` and
 * `request.url` never name the real site, and Astro's own origin check (`security.checkOrigin`, on by default)
 * refuses every POST whose Origin is the real address unless it also carries `Sec-Fetch-Site: same-origin`. A
 * browser sends that header and passes; a client that sends only Origin (a script, an older browser, a test) gets
 * `403 Cross-site POST form submissions are forbidden` before any route or middleware runs.
 */

/**
 * One entry of Astro's `security.allowedDomains`.
 *
 * @example
 * ```ts
 * import type { AllowedDomain } from '@exponentialcms/astro';
 *
 * const domain: AllowedDomain = { protocol: 'https', hostname: 'www.example.com', port: '443' };
 * console.log(domain.hostname);
 * ```
 */
export interface AllowedDomain {
  /** `http` or `https`, without the colon. */
  protocol: string;
  /** The host name of the app, lower case. */
  hostname: string;
  /** The port, always explicit (`443` for https without one), so an X-Forwarded-Port of a proxy is accepted. */
  port: string;
}

/**
 * The part of Astro's `security` option that {@link appSecurity} sets.
 *
 * @example
 * ```ts
 * import { appSecurity, type AppSecurity } from '@exponentialcms/astro';
 *
 * const security: AppSecurity = appSecurity(process.env['APP_URL']);
 * console.log(security.allowedDomains ?? 'Astro defaults');
 * ```
 */
export interface AppSecurity {
  /** Hosts Astro may take from the request: the app's own address only. */
  allowedDomains?: AllowedDomain[];
}

const DEFAULT_PORTS: Readonly<Record<string, string>> = { http: '80', https: '443' };

/**
 * Astro's `security` settings that make the app's public address trusted: `allowedDomains` holds exactly the
 * protocol, host and port of `appUrl`. With it, a request for that address gets its real URL, and a same-origin
 * POST that carries only `Origin: <appUrl>` passes Astro's origin check; a POST from another origin is still refused
 * (`checkOrigin` stays on). Read APP_URL when the config is loaded (`npm run build`), since Astro writes these
 * settings into the build. Without an address it returns `{}`: Astro's defaults.
 *
 * @param appUrl - The public address of the app, such as `https://www.example.com` (path, query and hash are ignored).
 * @returns The value for `security` in astro.config (spread it to add more settings).
 * @throws TypeError when `appUrl` is not an http or https address.
 *
 * @example
 * ```ts
 * import { appSecurity } from '@exponentialcms/astro';
 *
 * const security = appSecurity('https://www.example.com');
 * // { allowedDomains: [{ protocol: 'https', hostname: 'www.example.com', port: '443' }] }
 * console.log(security.allowedDomains?.[0]?.port);
 * // in astro.config.mjs: defineConfig({ security: appSecurity(process.env.APP_URL), ... })
 * ```
 */
export function appSecurity(appUrl: string | URL | undefined | null): AppSecurity {
  if (appUrl === undefined || appUrl === null || appUrl === '') return {};
  let url: URL;
  try {
    url = new URL(appUrl);
  } catch {
    throw new TypeError(`appSecurity(): not an address: ${String(appUrl)}`);
  }
  const protocol = url.protocol.slice(0, -1);
  const fallbackPort = DEFAULT_PORTS[protocol];
  if (fallbackPort === undefined) throw new TypeError(`appSecurity(): the address must use http or https: ${url.href}`);
  if (url.username || url.password) throw new TypeError('appSecurity(): the address must not carry a user name or password');
  return { allowedDomains: [{ protocol, hostname: url.hostname, port: url.port || fallbackPort }] };
}
