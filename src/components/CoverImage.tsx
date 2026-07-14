'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

// Local themed placeholder (night/cyan) swapped in when a remote cover URL is
// dead. Many covers in locations.ts point at images.unsplash.com and some of
// those have gone 404 over time; rather than audit each URL, this wrapper
// catches the optimizer's upstream failure at runtime and falls back, so the
// UI never shows a broken-image box.
const FALLBACK = '/covers/placeholder.svg';

export default function CoverImage({ src, alt, ...rest }: ImageProps) {
  const [errored, setErrored] = useState(false);
  return (
    <Image
      {...rest}
      src={errored ? FALLBACK : (src as string)}
      alt={alt}
      onError={() => setErrored(true)}
    />
  );
}
