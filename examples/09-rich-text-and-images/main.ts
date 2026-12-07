// richTextHtml() and expImageAttributes(): what RichText.astro and ExpImage.astro render, from a query answer.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { escapeHtml } from '@exponentialcms/richtext';
import { expImageAttributes, richTextHtml } from '@exponentialcms/astro/components';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Article: () => ({
      data: {
        node: {
          body: {
            xml: '<section><header>Harbour</header><paragraph>Read <link node_id="60">about us</link>, not '
              + '<link href="javascript:alert(1)">this</link>.</paragraph><paragraph><embed object_id="77"/></paragraph></section>',
            links: [{ nodeId: 60, href: '/about-us' }],
          },
          image: {
            alt: 'The harbour at dawn',
            variations: [
              { alias: 'i480', url: '/images/harbour-480.jpg', width: 480, height: 320 },
              { alias: 'i1200', url: '/images/harbour-1200.jpg', width: 1200, height: 800 },
            ],
          },
        },
      },
    }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });

type Article = {
  node: {
    body: { xml: string; links: { nodeId: number; href: string }[] };
    image: { alt: string; variations: { alias: string; url: string; width: number; height: number }[] };
  };
};
const { data } = await client.execute<Article>(
  'query Article { node(id: 61) { body { xml links { nodeId href } } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } } }',
);
assert.ok(data);

// <RichText xml={body.xml} links={body.links} headingOffset={1} renderEmbed={...} />
const html = richTextHtml({
  xml: data.node.body.xml,
  links: data.node.body.links,
  headingOffset: 1,
  renderEmbed: (embed) => (embed.objectId ? `<figure data-object="${escapeHtml(String(embed.objectId))}"></figure>` : null),
});
show(html);
assert.equal(html, '<h2>Harbour</h2>\n<p>Read <a href="/about-us">about us</a>, not this.</p>\n<figure data-object="77"></figure>');

// <ExpImage image={image} alias="i1200" srcSetAliases={['i480', 'i1200']} sizes="100vw" />
const img = expImageAttributes({ image: data.node.image, alias: 'i1200', srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
show(img);
assert.deepEqual(img, {
  src: '/images/harbour-1200.jpg',
  alt: 'The harbour at dawn',
  width: 1200,
  height: 800,
  srcset: '/images/harbour-480.jpg 480w, /images/harbour-1200.jpg 1200w',
  sizes: '100vw',
  loading: 'lazy',
  decoding: 'async',
});
// an alias the query did not ask for: ExpImage renders nothing
assert.equal(expImageAttributes({ image: data.node.image, alias: 'original' }), null);
