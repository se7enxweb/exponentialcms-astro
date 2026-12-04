/**
 * An Astro content loader (Astro 5 content layer) for the content below a node of Exponential:
 *
 *   // src/content.config.ts
 *   import { defineCollection } from 'astro:content';
 *   import { exponentialLoader } from '@exponentialcms/astro';
 *   const articles = defineCollection({
 *     loader: exponentialLoader({ client, parentId: 556, classes: ['ng_article'], depth: 3,
 *                                 selection: 'name url ... on ng_article { title intro { html } }' }),
 *   });
 *
 * Each entry is a content: its id is the node id, its data the fields the selection asks for, its digest a digest of
 * those fields (Astro's generateDigest), so an entry whose fields did not change is neither parsed nor stored again.
 * A walk that does not reach the end (a repeated or missing cursor, maxPages) throws and deletes nothing.
 */

import type { ExponentialClient } from '@exponentialcms/client';

/**
 * What the loader needs of the context Astro hands a content loader. It is structural (the package does not import
 * Astro), so a context of your own works too: in tests, or to run the loader outside Astro. `store.get`,
 * `parseData` and `generateDigest` are optional; without `get` every entry is stored again on every load, without
 * `generateDigest` the digest is `JSON.stringify` of the node.
 *
 * @example
 * ```ts
 * import { exponentialLoader, type LoaderContext } from '@exponentialcms/astro';
 *
 * const entries = new Map<string, { id: string; data: Record<string, unknown>; digest?: string | number }>();
 * const context: LoaderContext = {
 *   store: {
 *     set: (entry) => void entries.set(entry.id, entry),
 *     get: (id) => entries.get(id),
 *     keys: () => entries.keys(),
 *     delete: (id) => void entries.delete(id),
 *     clear: () => entries.clear(),
 *   },
 *   logger: { info: console.log, warn: console.warn },
 * };
 * await exponentialLoader({ client, parentId: 2, selection: 'name' }).load(context);
 * ```
 */
export interface LoaderContext {
  store: {
    set(entry: { id: string; data: Record<string, unknown>; digest?: string | number }): unknown;
    clear(): void;
    keys(): Iterable<string>;
    delete(id: string): void;
    get?(id: string): { digest?: string | number } | undefined;
  };
  logger: { info(message: string): void; warn(message: string): void };
  parseData?: (props: { id: string; data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  generateDigest?: (data: Record<string, unknown>) => string;
}

/**
 * The options of {@link exponentialLoader}. `client`, `parentId` and `selection` are required.
 *
 * @example
 * ```ts
 * import type { ExponentialLoaderOptions } from '@exponentialcms/astro';
 *
 * const options: ExponentialLoaderOptions = {
 *   client,                         // anything with the client's request()
 *   parentId: 556,                  // the node the content is below
 *   classes: ['ng_article'],        // only these classes (default: all)
 *   depth: 3,                       // 1 (default): children; more: the subtree
 *   selection: 'name url ... on ng_article { title intro { html } }',
 *   pageSize: 100,                  // per request (default 100)
 *   language: 'ger-DE',             // a translation (default: the siteaccess's)
 *   maxPages: 10_000,               // a longer walk throws (default 10 000)
 *   signal: AbortSignal.timeout(120_000), // cancels the walk (it then throws and deletes nothing)
 * };
 * ```
 */
export interface ExponentialLoaderOptions {
  client: Pick<ExponentialClient, 'request'>;
  /** The node the content is below. */
  parentId: number;
  classes?: string[];
  /** 1 (the default): the children; more: the subtree. */
  depth?: number;
  /** The fields of each content (id, modified and remoteId are always read). */
  selection: string;
  /**
   * At most this many per request (pages are read with cursors until the end). Default 100. When the server refuses a
   * page as too complex (`COMPLEXITY_LIMIT`, a rich selection times a large page), the page is asked again with half
   * the size, down to 1, and the walk goes on with the smaller size.
   */
  pageSize?: number;
  language?: string;
  /** A walk of more pages than this throws (and deletes nothing). Default 10000. */
  maxPages?: number;
  /** Cancels the walk: every request gets it, and an abort throws and deletes nothing. */
  signal?: AbortSignal;
}

/**
 * An object loader of Astro's content layer: a `name` and a `load(context)`. {@link exponentialLoader} returns one;
 * pass it as the `loader` of `defineCollection`.
 *
 * @example
 * ```ts
 * import { defineCollection } from 'astro:content';
 * import { exponentialLoader, type AstroLoader } from '@exponentialcms/astro';
 *
 * const loader: AstroLoader = exponentialLoader({ client, parentId: 556, selection: 'name url' });
 * export const collections = { articles: defineCollection({ loader }) };
 * ```
 */
export interface AstroLoader {
  name: string;
  load(context: LoaderContext): Promise<void>;
}

function isComplexityLimit(error: unknown): boolean {
  const codes = (error as { codes?: unknown } | null)?.codes;
  return Array.isArray(codes) && codes.includes('COMPLEXITY_LIMIT');
}

const QUERY = `query ExponentialAstroLoader($parentId: Int!, $classes: [String!], $depth: Int, $first: Int, $after: String, $language: String) {
  children(parentId: $parentId, classes: $classes, depth: $depth, first: $first, after: $after, language: $language, sortField: PATH, sortOrder: ASC) {
    pageInfo { hasNextPage endCursor }
    nodes { id remoteId modified location { id } SELECTION }
  }
}`;

interface Page {
  children: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: (Record<string, unknown> & { id: number; modified: string | null; location: { id: number } | null })[];
  };
}

/**
 * An Astro content loader (the content layer of Astro 5) for the content below a node of Exponential.
 *
 * `load()` reads the node's children (or its subtree, with `depth`) page by page with cursors, sorted by path, and
 * stores one entry per node: its id is the node id as a string, its data every field read (`id`, `remoteId`,
 * `modified`, `location` and the `selection`), its digest a digest of those fields. An entry whose digest did not
 * change is neither parsed nor stored again. After a complete walk, entries that were not seen are deleted. A walk
 * that does not reach the end (a missing or repeated cursor, more than `maxPages` pages, a failed request, an aborted
 * `signal`) throws and deletes nothing. A page the server refuses as too complex is asked again with half the page size. A node without a location is left out with a warning.
 *
 * @param options - See {@link ExponentialLoaderOptions}.
 * @returns An {@link AstroLoader} named `exponential`.
 * @throws TypeError when the selection has unbalanced braces, a `#` comment or a `"""` block string.
 *
 * @example
 * ```ts
 * // src/content.config.ts
 * import { defineCollection } from 'astro:content';
 * import { createClient } from '@exponentialcms/client';
 * import { exponentialLoader } from '@exponentialcms/astro';
 *
 * const cms = createClient({ url: import.meta.env.EXPONENTIAL_URL, siteaccess: 'site' });
 *
 * export const collections = {
 *   articles: defineCollection({
 *     loader: exponentialLoader({
 *       client: cms,
 *       parentId: 556,
 *       classes: ['ng_article'],
 *       depth: 3,
 *       selection: 'name url ... on ng_article { title intro { html } }',
 *     }),
 *   }),
 * };
 * ```
 */
export function exponentialLoader(options: ExponentialLoaderOptions): AstroLoader {
  if (/[{}]/.test(options.selection) && options.selection.split('{').length !== options.selection.split('}').length) {
    throw new TypeError('The selection has unbalanced braces');
  }
  if (/#|"""/.test(options.selection)) {
    throw new TypeError('A selection may not hold a comment or a block string');
  }
  // a function as the replacement: $& and $' in the selection stay as they are
  const query = QUERY.replace('SELECTION', () => options.selection);
  const maxPages = options.maxPages ?? 10_000;
  return {
    name: 'exponential',
    async load(context) {
      const digestOf = context.generateDigest ?? ((data: Record<string, unknown>) => JSON.stringify(data));
      const seen = new Set<string>();
      const cursors = new Set<string>();
      let after: string | null = null;
      let pages = 0;
      let pageSize = Math.max(1, Math.floor(options.pageSize ?? 100));
      const signal = options.signal;
      for (;;) {
        signal?.throwIfAborted();
        const variables: Record<string, unknown> = { parentId: options.parentId, depth: options.depth ?? 1, first: pageSize };
        if (options.classes) variables['classes'] = options.classes;
        if (options.language) variables['language'] = options.language;
        if (after) variables['after'] = after;
        let page: Page;
        try {
          page = await options.client.request<Page>(query, variables, signal ? { signal } : {});
        } catch (error) {
          // a page too complex for the server: the same page again, half the size (the cursor stays valid)
          if (pageSize > 1 && isComplexityLimit(error)) {
            pageSize = Math.max(1, Math.floor(pageSize / 2));
            context.logger.warn(`exponential: the page was too complex for the server, asking for ${pageSize} at a time`);
            continue;
          }
          throw error;
        }
        pages++;
        for (const node of page.children.nodes) {
          if (!node.location || typeof node.location.id !== 'number') {
            context.logger.warn(`exponential: content ${String(node.id)} has no location, left out`);
            continue;
          }
          const id = String(node.location.id);
          seen.add(id);
          // the digest covers everything the selection read: a moved node, a new URL alias or another language
          // changes it even when the content's modified time does not
          const digest = digestOf(node);
          if (context.store.get?.(id)?.digest === digest) continue;
          const data = context.parseData ? await context.parseData({ id, data: node }) : node;
          context.store.set({ id, data, digest });
        }
        const { hasNextPage, endCursor } = page.children.pageInfo;
        if (!hasNextPage) break;
        // an incomplete walk never deletes: what it did not reach may still exist
        if (!endCursor) throw new Error('exponential: the server said there is a next page but gave no cursor');
        if (cursors.has(endCursor)) throw new Error(`exponential: the server repeated the cursor ${endCursor}`);
        if (pages >= maxPages) throw new Error(`exponential: more than ${maxPages} pages below node ${options.parentId}`);
        cursors.add(endCursor);
        after = endCursor;
      }
      for (const id of [...context.store.keys()]) {
        if (!seen.has(id)) context.store.delete(id);
      }
      context.logger.info(`exponential: ${seen.size} entries below node ${options.parentId}`);
    },
  };
}
