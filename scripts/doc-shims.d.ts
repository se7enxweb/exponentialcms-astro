// Module shims for the documentation's code blocks. Astro is not installed in this repository (the package has no
// import of it), so the few Astro APIs the documents use are declared here with the shapes Astro 5 gives them.

interface ImportMetaEnv {
  readonly EXPONENTIAL_URL: string;
  readonly EXPONENTIAL_SITEACCESS?: string;
  readonly EXPONENTIAL_API_KEY: string;
  readonly EXPONENTIAL_WEBHOOK_SECRET: string;
  readonly BUILD_HOOK_URL: string;
  readonly [key: string]: string | boolean | undefined;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'astro:content' {
  export interface CollectionEntry {
    id: string;
    data: Record<string, unknown>;
  }
  export function defineCollection<T>(config: { loader: unknown; schema?: T }): { loader: unknown; schema?: T };
  export function getCollection(name: string): Promise<CollectionEntry[]>;
  export function getEntry(name: string, id: string): Promise<CollectionEntry | undefined>;
}

declare module 'astro/zod' {
  interface Schema<T> {
    parse(value: unknown): T;
    optional(): Schema<T | undefined>;
    nullable(): Schema<T | null>;
  }
  export const z: {
    object<T extends Record<string, Schema<unknown>>>(shape: T): Schema<{ [K in keyof T]: T[K] extends Schema<infer U> ? U : never }>;
    string(): Schema<string>;
    number(): Schema<number>;
  };
}

declare module 'astro' {
  export interface APIContext {
    request: Request;
    params: Record<string, string | undefined>;
  }
  export type APIRoute = (context: APIContext) => Response | Promise<Response>;
}
