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

/** What the loader needs of Astro's loader context (structural: no import of astro). */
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

export interface ExponentialLoaderOptions {
  client: Pick<ExponentialClient, 'request'>;
  /** The node the content is below. */
  parentId: number;
  classes?: string[];
  /** 1 (the default): the children; more: the subtree. */
  depth?: number;
  /** The fields of each content (id, modified and remoteId are always read). */
  selection: string;
  /** At most this many per request (pages are read with cursors until the end). Default 100. */
  pageSize?: number;
  language?: string;
  /** A walk of more pages than this throws (and deletes nothing). Default 10000. */
  maxPages?: number;
}

export interface AstroLoader {
  name: string;
  load(context: LoaderContext): Promise<void>;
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
      for (;;) {
        const variables: Record<string, unknown> = { parentId: options.parentId, depth: options.depth ?? 1, first: options.pageSize ?? 100 };
        if (options.classes) variables['classes'] = options.classes;
        if (options.language) variables['language'] = options.language;
        if (after) variables['after'] = after;
        const page: Page = await options.client.request<Page>(query, variables);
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
