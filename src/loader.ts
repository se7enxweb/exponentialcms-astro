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
 * Each entry is a content: its id is the node id, its data the fields the selection asks for, its digest the time it
 * was changed, so an unchanged entry is not parsed again.
 */

import type { ExponentialClient } from '@exponentialcms/client';

/** What the loader needs of Astro's loader context (structural: no import of astro). */
export interface LoaderContext {
  store: {
    set(entry: { id: string; data: Record<string, unknown>; digest?: string | number }): unknown;
    clear(): void;
    keys(): Iterable<string>;
    delete(id: string): void;
  };
  logger: { info(message: string): void; warn(message: string): void };
  parseData?: (props: { id: string; data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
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
  const query = QUERY.replace('SELECTION', options.selection);
  return {
    name: 'exponential',
    async load(context) {
      const seen = new Set<string>();
      let after: string | null = null;
      let pages = 0;
      do {
        const variables: Record<string, unknown> = { parentId: options.parentId, depth: options.depth ?? 1, first: options.pageSize ?? 100 };
        if (options.classes) variables['classes'] = options.classes;
        if (options.language) variables['language'] = options.language;
        if (after) variables['after'] = after;
        const page: Page = await options.client.request<Page>(query, variables);
        for (const node of page.children.nodes) {
          const id = String(node.location?.id ?? node.id);
          seen.add(id);
          const data = context.parseData ? await context.parseData({ id, data: node }) : node;
          context.store.set({ id, data, digest: node.modified ?? '' });
        }
        after = page.children.pageInfo.hasNextPage ? page.children.pageInfo.endCursor : null;
        pages++;
      } while (after && pages < 10_000);
      for (const id of [...context.store.keys()]) {
        if (!seen.has(id)) context.store.delete(id);
      }
      context.logger.info(`exponential: ${seen.size} entries below node ${options.parentId}`);
    },
  };
}
