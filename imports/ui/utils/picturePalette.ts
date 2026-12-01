import { getImageUrl } from '/imports/ui/utils/imageHelper';

// The colours of a page taken from its picture: an organizer's page wears
// the hue of their profile picture instead of the site's green. The picture
// is read once, small, into a canvas; its most common lively hue becomes the
// theme scale (the same lightness steps as the site's own theme, see
// globalStylesManager) and the next distinct hue the accent in tegel's place.
// The dark shades and the accent are darkened until they read as text
// (WCAG 2.1 AA, 4.5:1), so a pale or yellow picture still gives legible
// buttons and chips.

export type PictureTheme = Record<string, string>;

const PAPER: [number, number, number] = [255, 253, 247];
const WHITE: [number, number, number] = [255, 255, 255];
const SIZE = 48;

// Twelve hue buckets of 30°
const BINS = 12;

const LIGHT_STEPS: [string, number][] = [
  ['50', 97],
  ['100', 92],
  ['200', 85],
  ['300', 75],
  ['400', 65],
];
const DARK_STEPS: [string, number][] = [
  ['500', 33],
  ['600', 27],
  ['700', 20],
  ['800', 12],
  ['900', 8],
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return [0, 0, l];
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const luminance = ([r, g, b]: [number, number, number]) => {
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const contrast = (a: [number, number, number], b: [number, number, number]) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// The lightness at or below `l` where the colour reads against `against`
function legible(
  h: number,
  s: number,
  l: number,
  against: [number, number, number]
) {
  let lightness = l;
  while (lightness > 5 && contrast(hslToRgb(h, s, lightness), against) < 4.5) {
    lightness -= 1;
  }
  return lightness;
}

const hsl = (h: number, s: number, l: number) =>
  `hsl(${Math.round(h)}deg, ${Math.round(s)}%, ${Math.round(l)}%)`;

const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

interface Bucket {
  weight: number;
  sin: number;
  cos: number;
  saturation: number;
}

// The picture's hues, weighted by how coloured each pixel is. A muted
// picture still has a hue (a grey-purple map is purple, just quietly so);
// only near-grey, near-black and near-white pixels say nothing about it.
function huesOf(data: Uint8ClampedArray) {
  const buckets: Bucket[] = Array.from({ length: BINS }, () => ({
    weight: 0,
    sin: 0,
    cos: 0,
    saturation: 0,
  }));
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) {
      continue;
    }
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.04 || l < 0.08 || l > 0.94) {
      continue;
    }
    const weight = s * (1 - Math.abs(l - 0.5) * 1.2);
    const bucket = buckets[Math.floor(h / (360 / BINS)) % BINS];
    const rad = (h * Math.PI) / 180;
    bucket.weight += weight;
    bucket.sin += Math.sin(rad) * weight;
    bucket.cos += Math.cos(rad) * weight;
    bucket.saturation += s * weight;
  }
  return buckets;
}

// A bucket's hue and how much of the picture is near it: the bucket's own
// pixels give the hue, and a quarter of its neighbours' count towards its
// weight, so a hue on the edge between two buckets is not split in half,
// yet a neighbour (the red of a few candles) does not pull the hue over.
function hueAround(buckets: Bucket[], index: number) {
  const own = buckets[index];
  const near = [-1, 1].map((o) => buckets[(index + o + BINS) % BINS]);
  return {
    weight: own.weight + near.reduce((sum, b) => sum + b.weight / 4, 0),
    hue: ((Math.atan2(own.sin, own.cos) * 180) / Math.PI + 360) % 360,
    saturation: own.weight ? (own.saturation / own.weight) * 100 : 0,
  };
}

/** The page's colours as CSS custom properties, from two hues. */
export function themeFromHues(
  hue: number,
  saturation: number,
  accentHue: number,
  accentSaturation: number
): PictureTheme {
  // A muted picture still gives a colour one can see
  const s = clamp(saturation, 28, 68);
  const theme: PictureTheme = {};
  LIGHT_STEPS.forEach(([step, l]) => {
    theme[`--picture-${step}`] = hsl(hue, s, l);
  });
  // 500 is the lightest shade white text must still read on
  const top = legible(hue, s, DARK_STEPS[0][1], WHITE);
  DARK_STEPS.forEach(([step, l]) => {
    theme[`--picture-${step}`] = hsl(hue, s, Math.min(l, top));
  });
  const as = clamp(accentSaturation, 38, 72);
  const accent = legible(accentHue, as, 42, PAPER);
  theme['--picture-accent'] = hsl(accentHue, as, accent);
  theme['--picture-accent-600'] = hsl(accentHue, as, accent - 8);
  theme['--picture-accent-100'] = hsl(accentHue, as, 91);
  // The rest of the page: the floor under everything, its glows, the
  // lines, and the text, a dark and a soft one leaning towards the hue.
  // The soft text has to read on the floor as well as on paper.
  const golv = { s: s * 0.6, l: 90 };
  theme['--picture-golv'] = hsl(hue, golv.s, golv.l);
  theme['--picture-glod-a'] = hsl(hue, s, 80);
  theme['--picture-glod-b'] = hsl(accentHue, as * 0.6, 86);
  theme['--picture-tavla'] = hsl(hue, s * 0.6, 84);
  theme['--picture-linje'] = hsl(hue, s * 0.45, 82);
  const ms = Math.min(s, 28);
  theme['--picture-mylla'] = hsl(hue, ms, 15);
  theme['--picture-mylla-soft'] = hsl(
    hue,
    ms * 0.6,
    legible(hue, ms * 0.6, 40, hslToRgb(hue, golv.s, golv.l))
  );
  return theme;
}

/** The colours of a colour world's ink (a hex colour): a place's glows. */
export function themeFromInk(ink: string): PictureTheme {
  const rgb = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16));
  const [h, s] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return themeFromHues(h, s * 100, h, s * 100);
}

/** The two hues of a picture's pixels, or null when it is all grey. */
export function themeFromPixels(data: Uint8ClampedArray): PictureTheme | null {
  const buckets = huesOf(data);
  const total = buckets.reduce((sum, b) => sum + b.weight, 0);
  // Barely coloured on the whole: a grey picture keeps the site's own
  // colours
  if (total < (data.length / 4) * 0.012) {
    return null;
  }
  const scored = buckets.map((_, i) => ({ i, ...hueAround(buckets, i) }));
  const main = scored.reduce((best, b) => (b.weight > best.weight ? b : best));
  const accent = scored
    .filter((b) => hueDistance(b.hue, main.hue) >= 60)
    .reduce<(typeof scored)[number] | null>(
      (best, b) => (!best || b.weight > best.weight ? b : best),
      null
    );
  const useAccent = accent && accent.weight >= main.weight * 0.15;
  return themeFromHues(
    main.hue,
    main.saturation,
    useAccent ? accent.hue : main.hue,
    useAccent ? accent.saturation : main.saturation
  );
}

// A picture on this site's /media is read from the page's own origin, so the
// canvas is not tainted when the stored address names the public domain.
const sameOrigin = (url: string) => {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.pathname.startsWith('/media/')
      ? parsed.pathname + parsed.search
      : parsed.href;
  } catch {
    return url;
  }
};

const cache = new Map<string, Promise<PictureTheme | null>>();

/** The colours of a picture; null when it cannot be read or has none. */
export function pictureTheme(src: string): Promise<PictureTheme | null> {
  const known = cache.get(src);
  if (known) {
    return known;
  }
  const found = new Promise<PictureTheme | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(img, 0, 0, SIZE, SIZE);
        resolve(themeFromPixels(context.getImageData(0, 0, SIZE, SIZE).data));
      } catch {
        // A picture from elsewhere without CORS: keep the site's colours
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = sameOrigin(getImageUrl(src, 'small') || src);
  });
  cache.set(src, found);
  return found;
}
