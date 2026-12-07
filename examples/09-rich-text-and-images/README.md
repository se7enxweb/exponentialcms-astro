# 09: Rich text and images

**Shows:** `richTextHtml(props)`, `RichTextProps`, `expImageAttributes(props)`, `ExpImageProps` and
`ExpImageAttributes`: what the components `RichText.astro` and `ExpImage.astro` render.

```bash
npm run build && npm run examples -- 09
```

The query asks for the rich text field's `xml` and `links` (the addresses the server resolved for links into the
site) and for the image variations the page shows. `richTextHtml()` escapes every text and attribute and drops the
`javascript:` link (its text stays); the embed is rendered by your `renderEmbed`, which escapes what it puts in.
`expImageAttributes()` gives the `<img>` attributes with a `srcset`, `loading="lazy"` and `decoding="async"`, and
`null` for an alias that was not asked for. In a page:

```astro
---
import RichText from '@exponentialcms/astro/RichText.astro';
import ExpImage from '@exponentialcms/astro/ExpImage.astro';
const { node } = Astro.props;
---
<ExpImage image={node.image} alias="i1200" srcSetAliases={['i480', 'i1200']} sizes="100vw" loading="eager" />
<RichText xml={node.body.xml} links={node.body.links} headingOffset={1} as="article" />
```

See [docs/components.md](../../docs/components.md).
