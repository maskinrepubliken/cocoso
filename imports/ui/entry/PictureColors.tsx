import React, { useEffect, useState } from 'react';

import { styled } from '/stitches.config';
import {
  pictureTheme,
  type PictureTheme,
} from '/imports/ui/utils/picturePalette';

// A part of a page in the colours of a picture. The outer element holds the
// picture's colours in typed properties (--picture-*, registered in
// main.css), starting from the site's own; the inner one hands them on as
// the theme the page's parts already use. Once the picture is read the
// typed properties change and fade, and with them every button, chip and
// band below. Two elements, as one property cannot refer to the other on
// the same element without a cycle.

const STEPS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
];
const ACCENTS: [string, string][] = [
  ['accent', '--cocoso-tegel'],
  ['accent-600', '--cocoso-tegel-600'],
  ['accent-100', '--cocoso-tegel-100'],
];

const FADE = '1.1s cubic-bezier(0.33, 0, 0.2, 1)';

const outer: Record<string, string> = {};
const inner: Record<string, string> = {};
STEPS.forEach((step) => {
  outer[`--picture-${step}`] = `var(--cocoso-colors-theme-${step})`;
  inner[`--cocoso-colors-theme-${step}`] = `var(--picture-${step})`;
});
ACCENTS.forEach(([name, site]) => {
  outer[`--picture-${name}`] = `var(${site})`;
  inner[site] = `var(--picture-${name})`;
});

const Holder = styled('div', {
  ...outer,
  transition: [...STEPS, ...ACCENTS.map(([name]) => name)]
    .map((name) => `--picture-${name} ${FADE}`)
    .join(', '),
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
});

const Wearer = styled('div', inner);

/** The colours of a picture, once read; null until then or without one. */
export function usePictureTheme(src?: string | null): PictureTheme | null {
  // Kept with the picture it was read from, so a changed picture does not
  // show the previous one's colours while it is read
  const [read, setRead] = useState<{
    src: string;
    theme: PictureTheme | null;
  } | null>(null);
  useEffect(() => {
    if (!src) {
      return undefined;
    }
    let current = true;
    pictureTheme(src).then((theme) => {
      if (current) {
        setRead({ src, theme });
      }
    });
    return () => {
      current = false;
    };
  }, [src]);
  return read && read.src === src ? read.theme : null;
}

export default function PictureColors({
  src,
  children,
}: {
  src?: string | null;
  children: React.ReactNode;
}) {
  const theme = usePictureTheme(src);
  return (
    <Holder style={theme || undefined}>
      <Wearer>{children}</Wearer>
    </Holder>
  );
}
