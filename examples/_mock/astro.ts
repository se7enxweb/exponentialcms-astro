/**
 * Stand-ins for what Astro 5 hands a content loader, for the examples: a data store with the methods Astro's
 * DataStore has (set, get, keys, delete, clear, with a digest per entry), a logger that records its lines, a
 * generateDigest like Astro's (a hash of the data), and a parseData that validates entries the way a collection
 * `schema` does. Astro itself is not installed here: this package needs none of it at run time.
 */
import { createHash } from 'node:crypto';
import type { LoaderContext } from '@exponentialcms/astro';

export interface StoredEntry {
  id: string;
  data: Record<string, unknown>;
  digest?: string | number;
}

export interface FakeAstro {
  context: LoaderContext;
  entries: Map<string, StoredEntry>;
  logs: { level: 'info' | 'warn'; message: string }[];
  /** How many entries parseData was called for. */
  parsed: number;
}

/** A loader context; `validate` stands for a collection schema (throw to refuse an entry). */
export function fakeAstro(options: { validate?: (data: Record<string, unknown>) => Record<string, unknown>; seed?: StoredEntry[] } = {}): FakeAstro {
  const entries = new Map<string, StoredEntry>((options.seed ?? []).map((e) => [e.id, e]));
  const fake: FakeAstro = {
    entries,
    logs: [],
    parsed: 0,
    context: {
      store: {
        set: (entry) => {
          entries.set(entry.id, entry);
          return true;
        },
        get: (id) => entries.get(id),
        keys: () => entries.keys(),
        delete: (id) => void entries.delete(id),
        clear: () => entries.clear(),
      },
      logger: {
        info: (message) => void fake.logs.push({ level: 'info', message }),
        warn: (message) => void fake.logs.push({ level: 'warn', message }),
      },
      parseData: async ({ data }) => {
        fake.parsed++;
        return options.validate ? options.validate(data) : data;
      },
      generateDigest: (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16),
    },
  };
  return fake;
}

/** A node of the mock content tree, as the loader's query reads it. */
export interface TreeNode {
  id: number;
  remoteId: string;
  modified: string;
  location: { id: number } | null;
  [field: string]: unknown;
}

/** An answer of the loader's query (children with cursors): one page of `nodes`, `pageSize` per page. */
export function childrenPage(nodes: TreeNode[], first: number, after: string | undefined): { children: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: TreeNode[] } } {
  const start = after ? Number(after.replace('cursor:', '')) : 0;
  const slice = nodes.slice(start, start + first);
  const end = start + slice.length;
  return { children: { pageInfo: { hasNextPage: end < nodes.length, endCursor: slice.length ? `cursor:${end}` : null }, nodes: slice } };
}

/** Articles below node 556, as the demo content has them. */
export function articles(count: number): TreeNode[] {
  return Array.from({ length: count }, (_, i) => ({
    id: 300 + i,
    remoteId: `article-${i}`,
    modified: '2026-10-30T09:15:02+00:00',
    location: { id: 860 + i },
    name: `Article ${i + 1}`,
    url: `/fitness/article-${i + 1}`,
  }));
}
