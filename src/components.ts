/**
 * What the Astro components `RichText.astro` and `ExpImage.astro` render, as plain functions: the components are
 * thin templates over them, so the same output is available to an endpoint, a Markdown pipeline or a test.
 *
 *   import RichText from '@exponentialcms/astro/RichText.astro';
 *   import ExpImage from '@exponentialcms/astro/ExpImage.astro';
 *
 * Imported from `@exponentialcms/astro/components`, so the main entry (the loader and the endpoint) does not need
 * `@exponentialcms/richtext`.
 */

import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';
import { parseRichText, toHtml, type RenderOptions, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * The props of `RichText.astro` (and of {@link richTextHtml}): the stored XML (`xml`) or a parsed tree (`document`,
 * which wins), and the render options of `toHtml()` of `@exponentialcms/richtext`.
 *
 * `renderEmbed` and `renderCustom` return HTML that is inserted as it is: escape every value you put in it
 * (`escapeHtml` of `@exponentialcms/richtext`). Everything else is escaped by the renderer.
 *
 * @example
 * ```ts
 * import { escapeHtml } from '@exponentialcms/richtext';
 * import type { RichTextProps } from '@exponentialcms/astro/components';
 *
 * const props: RichTextProps = {
 *   xml: '<section><paragraph>See <link node_id="60">about us</link>.</paragraph></section>',
 *   links: [{ nodeId: 60, href: '/about-us' }],
 *   headingOffset: 1,
 *   renderEmbed: (embed) => (embed.objectId ? `<figure data-object="${escapeHtml(String(embed.objectId))}"></figure>` : null),
 * };
 * ```
 */
export interface RichTextProps extends RenderOptions {
  /** The stored XML (the field `xml` of RichText); `null`, `undefined` or `''` render nothing. */
  xml?: string | null | undefined;
  /** A tree parsed by `parseRichText()`; wins over `xml`. */
  document?: RichTextDocument | null | undefined;
}

/**
 * The HTML that `RichText.astro` inserts: the rich text (`ezxmltext`) parsed and rendered by `toHtml()` of
 * `@exponentialcms/richtext`. Every text and attribute is escaped, link addresses keep a safe scheme only
 * (`javascript:` and the like render the text without a link), `target="_blank"` links get
 * `rel="noopener noreferrer"`, and links into the site take their address from `links` (the field `links` of the
 * GraphQL answer) or `resolveLink`. Only the HTML your own `renderEmbed` and `renderCustom` return is inserted as it is.
 *
 * @param props - See {@link RichTextProps}.
 * @returns The HTML string (`''` for an empty field).
 *
 * @example
 * ```ts
 * import { richTextHtml } from '@exponentialcms/astro/components';
 *
 * const html = richTextHtml({
 *   xml: '<section><paragraph>Hello <strong>world</strong> &amp; <link href="javascript:alert(1)">this</link></paragraph></section>',
 * });
 * // '<p>Hello <strong>world</strong> &amp; this</p>'
 * ```
 */
export function richTextHtml(props: RichTextProps): string {
  const document = props.document ?? parseRichText(props.xml);
  const options: RenderOptions = {};
  if (props.resolveLink) options.resolveLink = props.resolveLink;
  if (props.links) options.links = props.links;
  if (props.renderEmbed) options.renderEmbed = props.renderEmbed;
  if (props.renderCustom) options.renderCustom = props.renderCustom;
  if (typeof props.headingOffset === 'number' && Number.isFinite(props.headingOffset)) options.headingOffset = Math.trunc(props.headingOffset);
  return toHtml(document, options);
}

/**
 * The props of `ExpImage.astro` (and of {@link expImageAttributes}).
 *
 * @example
 * ```ts
 * import type { ExpImageProps } from '@exponentialcms/astro/components';
 *
 * // image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }
 * const props: ExpImageProps = { image: null, alias: 'i1200', srcSetAliases: ['i480', 'i1200'], sizes: '100vw', loading: 'eager', class: 'hero' };
 * ```
 */
export interface ExpImageProps {
  /** The Image value of the query (`image { alt variations(aliases: [...]) { alias url width height } }`). */
  image: ImageValueLike | null | undefined;
  /** The alias to show (one of the variations asked for). */
  alias: string;
  /** Aliases for `srcset`, by width (variations asked for). */
  srcSetAliases?: string[] | undefined;
  /** The `sizes` attribute; used only with a `srcset`. */
  sizes?: string | undefined;
  /** Alternative text when the image has none (default `''`, decorative). */
  alt?: string | undefined;
  /** `lazy` (default) or `eager` (an image above the fold). */
  loading?: 'lazy' | 'eager' | undefined;
  /** The `class` attribute. */
  class?: string | undefined;
}

/**
 * The attributes `ExpImage.astro` puts on its `<img>`: those of `imageAttributes()` of `@exponentialcms/client`,
 * plus `loading`, `decoding` and `class`.
 *
 * @example
 * ```ts
 * import type { ExpImageAttributes } from '@exponentialcms/astro/components';
 *
 * const attributes: ExpImageAttributes = { src: '/a.jpg', alt: '', width: 480, height: 320, loading: 'lazy', decoding: 'async' };
 * ```
 */
export interface ExpImageAttributes extends ImageAttributes {
  loading: 'lazy' | 'eager';
  decoding: 'async';
  class?: string;
}

/**
 * The attributes of the `<img>` of one image alias: `src`, `alt`, `width` and `height` (positive integers only),
 * a `srcset` of the other aliases by width with `sizes`, `loading="lazy"` unless you say `eager`, and
 * `decoding="async"`. `null` when the alias was not asked for or its address is not safe (`javascript:`, `data:`,
 * another host by `//`): `ExpImage.astro` then renders nothing.
 *
 * @param props - See {@link ExpImageProps}.
 *
 * @example
 * ```ts
 * import { expImageAttributes } from '@exponentialcms/astro/components';
 *
 * const image = { alt: 'Harbour', variations: [
 *   { alias: 'i480', url: '/i480.jpg', width: 480, height: 320 },
 *   { alias: 'i1200', url: '/i1200.jpg', width: 1200, height: 800 },
 * ] };
 * const img = expImageAttributes({ image, alias: 'i1200', srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
 * // { src: '/i1200.jpg', alt: 'Harbour', width: 1200, height: 800, srcset: '/i480.jpg 480w, /i1200.jpg 1200w',
 * //   sizes: '100vw', loading: 'lazy', decoding: 'async' }
 * ```
 */
export function expImageAttributes(props: ExpImageProps): ExpImageAttributes | null {
  const options: { srcSetAliases?: string[]; sizes?: string; alt?: string } = {};
  if (props.srcSetAliases) options.srcSetAliases = props.srcSetAliases;
  if (props.sizes) options.sizes = props.sizes;
  if (typeof props.alt === 'string') options.alt = props.alt;
  const attributes = imageAttributes(props.image, props.alias, options);
  if (!attributes) {
    return null;
  }
  const out: ExpImageAttributes = { ...attributes, loading: props.loading === 'eager' ? 'eager' : 'lazy', decoding: 'async' };
  if (props.class) out.class = props.class;
  return out;
}
