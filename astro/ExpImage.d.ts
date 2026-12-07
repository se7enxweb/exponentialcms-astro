// The type of ExpImage.astro for TypeScript and `astro check` (the component itself is compiled by Astro).
import type { ExpImageProps } from '@exponentialcms/astro/components';

export type { ExpImageProps };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the return type Astro gives every component
declare const ExpImage: (props: ExpImageProps) => any;
export default ExpImage;
