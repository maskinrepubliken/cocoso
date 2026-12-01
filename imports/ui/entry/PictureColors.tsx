import { useEffect, useState } from 'react';

import {
  pictureTheme,
  type PictureTheme,
} from '/imports/ui/utils/picturePalette';

// The whole page in the colours of a picture (an organizer's) or of a
// colour world (a place's), while the page is shown. The
// picture's colours go on <html> as typed properties (--picture-*), and the
// class there makes <body> take them as the site's own colours; main.css
// has both and the fade. Leaving the page fades back to the site's colours
// before the class is let go. Going from one organizer to the next fades
// straight from the one picture's colours to the other's.

const ACTIVE = 'picture-colors';
const FADE_MS = 1200;

let letGo: number | undefined;

const clear = (root: HTMLElement) => {
  Array.from(root.style)
    .filter((name) => name.startsWith('--picture-'))
    .forEach((name) => root.style.removeProperty(name));
};

/**
 * The colours of a picture, once read: undefined while it is read, null
 * without a picture or when it has no colours to give.
 */
export function usePictureTheme(
  src?: string | null
): PictureTheme | null | undefined {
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
  if (!src) {
    return null;
  }
  return read && read.src === src ? read.theme : undefined;
}

/**
 * The whole page in the given colours while it is shown: undefined keeps
 * what is on screen (a picture still being read), null the site's own.
 */
export function usePageColors(theme: PictureTheme | null | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    window.clearTimeout(letGo);
    root.classList.add(ACTIVE);
    return () => {
      clear(root);
      letGo = window.setTimeout(() => root.classList.remove(ACTIVE), FADE_MS);
    };
  }, []);

  useEffect(() => {
    // Keep the colours on screen while the next ones are found
    if (theme === undefined) {
      return;
    }
    const root = document.documentElement;
    if (theme) {
      Object.entries(theme).forEach(([name, value]) =>
        root.style.setProperty(name, value)
      );
    } else {
      clear(root);
    }
  }, [theme]);
}

/** The whole page in the colours of a picture, once it is read. */
export default function usePictureColors(src?: string | null) {
  usePageColors(usePictureTheme(src));
}
