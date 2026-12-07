// The type of RichText.astro for TypeScript and `astro check` (the component itself is compiled by Astro).
import type { RichTextProps } from '@exponentialcms/astro/components';

/** The props of RichText.astro: those of `richTextHtml()`, plus a wrapping element and its class. */
export interface RichTextComponentProps extends RichTextProps {
  /** A wrapping element: div, article, section, main or aside; anything else (or none) renders no wrapper. */
  as?: 'div' | 'article' | 'section' | 'main' | 'aside' | undefined;
  /** The class of the wrapping element. */
  class?: string | undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the return type Astro gives every component
declare const RichText: (props: RichTextComponentProps) => any;
export default RichText;
