# Components: RichText.astro and ExpImage.astro

**What this is.** The two Astro components of `@exponentialcms/astro`: `RichText.astro` renders a rich text field
(`ezxmltext`) of Exponential, `ExpImage.astro` an `<img>` of an image alias. **When to use it.** In any `.astro`
page or layout that shows content read with the client or the content loader.

Quick example:

```astro
---
import RichText from '@exponentialcms/astro/RichText.astro';
import ExpImage from '@exponentialcms/astro/ExpImage.astro';
const { node } = Astro.props;
---
<ExpImage image={node.image} alias="i1200" srcSetAliases={['i480', 'i1200']} sizes="(min-width: 800px) 50vw, 100vw" />
<RichText xml={node.body.xml} links={node.body.links} headingOffset={1} as="article" class="prose" />
```

They are the Astro counterparts of `RichText` / `ExpImage` of `@exponentialcms/react` and `ExpRichText` /
`ExpImage` of `@exponentialcms/vue`, with the same props and the same output rules. Both are thin templates over
functions of `@exponentialcms/astro/components`, `richTextHtml()` and `expImageAttributes()`, which you can call
yourself (in an endpoint, an RSS feed, a test).

## What to ask the query for

```graphql
query Article($id: Int!) {
  node(id: $id) {
    ... on ng_article {
      body { xml links { urlId nodeId objectId href anchor } }
      image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }
    }
  }
}
```

`links` gives the addresses the server resolved for the links into the site (with the reader's rights; `href: null`
when the reader may not see the target). Ask only for the aliases the page shows.

## RichText.astro

| Prop | Type | Default | Description |
|---|---|---|---|
| `xml` | `string \| null` | none | The stored XML (the field `xml`). Empty renders nothing. |
| `document` | `RichTextDocument` | none | A tree parsed by `parseRichText()`; wins over `xml`. |
| `links` | `RichTextLink[]` | none | The field's `links`: a link into the site takes its address from here. |
| `resolveLink` | `(link: LinkAttributes) => string \| null \| undefined` | none | Your address of a link; `undefined` falls back to `links`, then the link's `href`; `null` renders the text only. |
| `renderEmbed` | `(embed: EmbedAttributes, inline: boolean) => string \| null \| undefined` | embeds left out | HTML of an embedded object. **Escape every value you put in it.** |
| `renderCustom` | `(name, attributes, childrenHtml, inline) => string` | a `div` / `span` with `data-custom` | HTML of a custom tag. **Escape every value you put in it.** |
| `headingOffset` | `number` | `0` | Added to every heading level, between h1 and h6. |
| `as` | `'div' \| 'article' \| 'section' \| 'main' \| 'aside'` | no wrapper | A wrapping element; any other value renders no wrapper. |
| `class` | `string` | none | The class of the wrapping element. |

What it guarantees:

- Every text and attribute is escaped: the XML of an editor cannot inject markup or script.
- Link addresses keep a safe scheme only (http, https, mailto, tel, a path or an anchor); a `javascript:` link
  renders its text without a link. `target="_blank"` links get `rel="noopener noreferrer"`.
- The HTML goes into the page through `<Fragment set:html>`; the only HTML that is not escaped by the renderer is
  what your own `renderEmbed` and `renderCustom` return.

An embed renderer that escapes what it inserts:

```ts
import { escapeHtml } from '@exponentialcms/richtext';
import type { RichTextProps } from '@exponentialcms/astro/components';

export const renderEmbed: RichTextProps['renderEmbed'] = (embed, inline) =>
  embed.objectId ? `<${inline ? 'span' : 'figure'} data-object="${escapeHtml(String(embed.objectId))}"></${inline ? 'span' : 'figure'}>` : null;
```

## ExpImage.astro

| Prop | Type | Default | Description |
|---|---|---|---|
| `image` | `{ alt?, variations? } \| null` | (required) | The Image value of the query. |
| `alias` | `string` | (required) | The alias for `src` (one of the variations asked for). |
| `srcSetAliases` | `string[]` | none | Aliases for `srcset`, by width. |
| `sizes` | `string` | none | The `sizes` attribute (only with a `srcset`). |
| `alt` | `string` | `''` | Alternative text when the image has none (empty: decorative). |
| `loading` | `'lazy' \| 'eager'` | `'lazy'` | `eager` for an image above the fold. |
| `class` | `string` | none | The class of the `<img>`. |

The `<img>` always has `decoding="async"`, `width` and `height` when the server sent positive integers (no layout
shift), and nothing at all is rendered when the alias was not asked for or its address is not safe (`javascript:`,
`data:`, another host by `//`).

## The same output without the components

```ts
import { expImageAttributes, richTextHtml } from '@exponentialcms/astro/components';

const html = richTextHtml({ xml: '<section><paragraph>Hello</paragraph></section>', headingOffset: 1 });
const img = expImageAttributes({ image: { alt: 'A cat', variations: [{ alias: 'i480', url: '/a.jpg', width: 480, height: 320 }] }, alias: 'i480' });
console.log(html, img?.src);
```

## Requirements

- Astro 5 or later (tested with Astro 5.18): Astro compiles the `.astro` files of the package like your own; the
  package's `astro` peer dependency and its `astro-component` keyword tell Vite not to externalize it.
- `@exponentialcms/richtext` ^1.0.0 for `RichText.astro` and `@exponentialcms/astro/components`.

See [security.md](security.md) and [api-reference.md](api-reference.md), and the runnable
[example 09](../examples/09-rich-text-and-images/).
