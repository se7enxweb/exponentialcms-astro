'use strict';
// RichText.astro and ExpImage.astro are Astro components: Astro compiles them as ES modules when an .astro file
// imports them. require() cannot load them; this file says so instead of failing with a syntax error.
throw new Error(
  '@exponentialcms/astro: RichText.astro and ExpImage.astro are Astro components; import them in an .astro file. ' +
    'For CommonJS code, require("@exponentialcms/astro/components") gives richTextHtml() and expImageAttributes().',
);
