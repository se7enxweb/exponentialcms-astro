import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transform } from '@astrojs/compiler';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parseRichText, escapeHtml } from '@exponentialcms/richtext';
import { expImageAttributes, richTextHtml } from '../src/components.js';

// build-test/test -> the repository root
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = resolve(here, '../astro');

const IMAGE = {
  alt: 'Harbour "at" <dawn>',
  variations: [
    { alias: 'small', url: '/small.jpg', width: 300, height: 200 },
    { alias: 'large', url: '/large.jpg', width: 1200, height: 800 },
    { alias: 'evil', url: 'javascript:alert(1)', width: 10, height: 10 },
    { alias: 'odd', url: '/odd.jpg', width: 1.5, height: -2 },
  ],
};

const XML = '<section><header>Title</header><paragraph>A &lt;script&gt; &amp; <strong>bold</strong> '
  + '<link href="javascript:alert(1)">bad</link> <link node_id="60">site</link> '
  + '<link href="https://example.com/" target="_blank">out</link></paragraph></section>';

/**
 * Compiles a component of astro/ the way Astro does (@astrojs/compiler), with its import of the package pointed at
 * the compiled source of this checkout, and returns the component.
 */
async function component(name: string): Promise<unknown> {
  const source = await readFile(join(root, 'astro', name), 'utf8');
  // the options Astro's own compile step uses (astro/dist/core/compile/compile.js)
  const compiled = await transform(source, { filename: `/astro/${name}`, internalURL: 'astro/compiler-runtime', resultScopedSlot: true, renderScript: true, resolvePath: async (specifier) => specifier });
  assert.deepEqual(compiled.diagnostics.filter((d) => d.severity === 1), [], `${name} compiles without errors`);
  const helpers = relative(out, resolve(here, '../src/components.js')).replace(/\\/g, '/');
  const code = compiled.code.replace(/(['"])@exponentialcms\/astro\/components\1/g, `'./${helpers}'`);
  assert.notEqual(code, compiled.code, `${name} imports @exponentialcms/astro/components`);
  await mkdir(out, { recursive: true });
  const file = join(out, `${name}.mjs`);
  await writeFile(file, code);
  return ((await import(pathToFileURL(file).href)) as { default: unknown }).default;
}

async function render(name: string, props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a compiled component, as Astro's factory type
  return container.renderToString((await component(name)) as any, { props });
}

test('richTextHtml escapes text, drops unsafe addresses and takes addresses from links', () => {
  const html = richTextHtml({ xml: XML, links: [{ nodeId: 60, href: '/about-us' }], headingOffset: 1 });
  assert.match(html, /<h2>Title<\/h2>/);
  assert.match(html, /A &lt;script&gt; &amp; <strong>bold<\/strong>/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, / bad /, 'an unsafe link keeps its text only');
  assert.match(html, /<a href="\/about-us">site<\/a>/);
  assert.match(html, /<a href="https:\/\/example.com\/" target="_blank" rel="noopener noreferrer">out<\/a>/);
  assert.equal(richTextHtml({ xml: null }), '');
  assert.equal(richTextHtml({}), '');
  assert.match(richTextHtml({ document: parseRichText('<section><paragraph>tree</paragraph></section>'), xml: XML }), /^<p>tree<\/p>$/, 'document wins over xml');
  assert.match(richTextHtml({ xml: XML, resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) }), /<a href="\/node\/60">site<\/a>/);
  assert.match(richTextHtml({ xml: XML, headingOffset: Number.NaN }), /<h1>Title<\/h1>/);
  assert.match(richTextHtml({ xml: XML, headingOffset: 99 }), /<h6>Title<\/h6>/);
});

test('richTextHtml passes embeds and custom tags to your renderers', () => {
  const xml = '<section><paragraph><embed object_id="12" size="large"/></paragraph><custom name="factbox"><paragraph>fact</paragraph></custom></section>';
  assert.doesNotMatch(richTextHtml({ xml }), /data-object/, 'an embed without a renderer is left out');
  const html = richTextHtml({
    xml,
    renderEmbed: (e) => `<figure data-object="${escapeHtml(String(e.objectId ?? ''))}"></figure>`,
    renderCustom: (name, _a, children, inline) => (inline ? children : `<aside class="${escapeHtml(name)}">${children}</aside>`),
  });
  assert.match(html, /<figure data-object="12"><\/figure>/);
  assert.match(html, /<aside class="factbox"><p>fact<\/p><\/aside>/);
});

test('expImageAttributes: a safe alias with sizes, srcset, lazy loading; nothing for an unsafe or missing one', () => {
  assert.deepEqual(expImageAttributes({ image: IMAGE, alias: 'large', srcSetAliases: ['small', 'large', 'evil', 'odd'], sizes: '100vw' }), {
    src: '/large.jpg',
    alt: 'Harbour "at" <dawn>',
    width: 1200,
    height: 800,
    srcset: '/small.jpg 300w, /large.jpg 1200w',
    sizes: '100vw',
    loading: 'lazy',
    decoding: 'async',
  });
  assert.equal(expImageAttributes({ image: IMAGE, alias: 'evil' }), null);
  assert.equal(expImageAttributes({ image: IMAGE, alias: 'none' }), null);
  assert.equal(expImageAttributes({ image: null, alias: 'large' }), null);
  const odd = expImageAttributes({ image: IMAGE, alias: 'odd', loading: 'eager', class: 'hero' });
  assert.deepEqual(odd, { src: '/odd.jpg', alt: 'Harbour "at" <dawn>', loading: 'eager', decoding: 'async', class: 'hero' }, 'no width or height that is not a positive integer');
  assert.equal(expImageAttributes({ image: { variations: IMAGE.variations }, alias: 'small', alt: 'fallback' })?.alt, 'fallback');
  assert.equal(expImageAttributes({ image: { variations: IMAGE.variations }, alias: 'small' })?.alt, '');
});

test('RichText.astro renders the escaped HTML, in an allowed wrapper only', async () => {
  const html = await render('RichText.astro', { xml: XML, links: [{ nodeId: 60, href: '/about-us' }], headingOffset: 1 });
  assert.equal(html, richTextHtml({ xml: XML, links: [{ nodeId: 60, href: '/about-us' }], headingOffset: 1 }));
  assert.doesNotMatch(html, /javascript:|<script/);
  const wrapped = await render('RichText.astro', { xml: '<section><paragraph>x</paragraph></section>', as: 'article', class: 'prose "x"' });
  assert.equal(wrapped, '<article class="prose &#34;x&#34;"><p>x</p></article>');
  assert.equal(await render('RichText.astro', { xml: '<section><paragraph>x</paragraph></section>', as: 'script' }), '<p>x</p>');
  assert.equal(await render('RichText.astro', { xml: null }), '');
});

test('ExpImage.astro renders a safe <img> with srcset and lazy loading, and nothing otherwise', async () => {
  const html = await render('ExpImage.astro', { image: IMAGE, alias: 'large', srcSetAliases: ['small', 'large', 'evil'], sizes: '100vw', class: 'hero' });
  assert.ok(html.startsWith('<img ') && html.endsWith('>') && !html.includes('<img', 1), 'one <img> element');
  assert.match(html, /src="\/large.jpg"/);
  // quotes are escaped; < and > are harmless inside a quoted attribute value
  assert.match(html, /alt="Harbour &#34;at&#34; <dawn>"/);
  assert.match(html, /width="1200"/);
  assert.match(html, /height="800"/);
  assert.match(html, /srcset="\/small.jpg 300w, \/large.jpg 1200w"/);
  assert.match(html, /sizes="100vw"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /decoding="async"/);
  assert.match(html, /class="hero"/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(await render('ExpImage.astro', { image: IMAGE, alias: 'small', loading: 'eager' }), /loading="eager"/);
  assert.equal(await render('ExpImage.astro', { image: IMAGE, alias: 'evil' }), '');
  assert.equal(await render('ExpImage.astro', { image: null, alias: 'large' }), '');
});
