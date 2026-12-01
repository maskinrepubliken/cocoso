import { getSeason, type Season } from '/imports/api/_utils/season';

// Helper for hue-based colors
const getColor = (hue: number, lightness: string, saturation: number = 80) =>
  `hsl(${hue}deg, ${saturation}%, ${lightness}%)`;

// "Hemma i Tranemo": the materials that do not come from the admin's hue.
// Paper for islands, mylla for text, tegel as the warm accent for what is
// near in time, lingon only for errors and counters. See docs/design.
// Tegel and the season accents are dark enough to be read as small text on
// paper and on every season's floor (WCAG 2.1 AA, 4.5:1).
const MATERIALS = `
      --cocoso-papper: #fffdf7;
      --cocoso-mylla: #22302a;
      --cocoso-mylla-soft: #5c6b60;
      --cocoso-tegel: #ad4f2c;
      --cocoso-tegel-600: #8f4024;
      --cocoso-tegel-100: #f6dfd2;
      --cocoso-lingon: #a8323a;
      --cocoso-lingon-100: #f5dcdc;
      --cocoso-skugga: 0 1px 2px rgba(60, 40, 20, 0.06), 0 6px 18px -14px rgba(60, 40, 20, 0.35);
      --cocoso-skugga-kort: 0 8px 22px -14px rgba(60, 40, 20, 0.45);
      --cocoso-skugga-meny: 0 12px 32px rgba(40, 30, 20, 0.16);
      --cocoso-font-display: Fraunces, Georgia, 'Times New Roman', serif;
      --cocoso-font-ui: Raleway, 'Helvetica Neue', Arial, sans-serif;
      --cocoso-radius-kort: 12px;
      --cocoso-radius-falt: 10px;
      --cocoso-radius-meny: 14px;
`;

// Four seasons, each with a colour world of its own: the floor and its
// woven grid (vav), the lines, the two glows in the hero and the notice
// board (tavla), the accent, and the theme's light shades (50–400: tints,
// bands, chips, what is hovered) in the season's hue. The dark shades
// (500–900) stay kommungrönt, only leaning with the season: olive in the
// autumn, spruce in the winter. The seven weekday tones of the weekly
// overview are the season's too.
// Every accent reads as small text on paper and on its own floor, and
// every 500 carries white text (WCAG 2.1 AA, 4.5:1).
interface SeasonColors {
  golv: string;
  vav: string;
  linje: string;
  glodA: string;
  glodB: string;
  tavla: string;
  accent: string;
  // The light shades' hue and saturation
  light: [number, number];
  // How far the dark shades turn from the theme's own hue
  darkTurn: number;
  // The weekdays' tones in "Sker varje vecka", Sunday first (Date.getDay)
  dagar: string[];
}

const SEASON_COLORS: Record<Season, SeasonColors> = {
  // Fresh leaves and blossom
  var: {
    golv: '#eef5e0',
    vav: '#1e4f1b',
    linje: '#d3e2bf',
    glodA: '#c5e3a6',
    glodB: '#f6d6df',
    tavla: '#d6ebbf',
    accent: '#ad4f2c',
    light: [95, 50],
    darkTurn: 0,
    // birch leaf, blossom, cowslip, grass, lilac, apricot; sage on Sunday
    dagar: [
      '#d6e6dc',
      '#e4efcf',
      '#f3d9df',
      '#f1e7b8',
      '#d3e7c4',
      '#dfdbef',
      '#f5dccb',
    ],
  },
  // Sun-bleached meadow, sun and lake
  sommar: {
    golv: '#f6f1dc',
    vav: '#6e5514',
    linje: '#e3d9b5',
    glodA: '#f5d77a',
    glodB: '#a9d6e5',
    tavla: '#f0dfa0',
    accent: '#a8462a',
    light: [48, 65],
    darkTurn: 4,
    // sand, sun, lake, peach, meadow, rose hip, linden
    dagar: [
      '#e8dcc0',
      '#f6e6a8',
      '#c9e3ea',
      '#f2d0b4',
      '#d9e6b1',
      '#f3d6c9',
      '#cfe0c6',
    ],
  },
  // Birch gold and rowan
  host: {
    golv: '#f4e9d6',
    vav: '#6e3c14',
    linje: '#e2d2b6',
    glodA: '#e8b878',
    glodB: '#d9967a',
    tavla: '#e6c99a',
    accent: '#a3421f',
    light: [32, 55],
    darkTurn: -23,
    // stone, sand, clay, ochre, olive, sage, terracotta: the earth tones
    dagar: [
      '#cdc3b4',
      '#e9dcc4',
      '#e2c6a8',
      '#d9c79a',
      '#c9cfa4',
      '#c3d1b8',
      '#d8bfa9',
    ],
  },
  // Frost, and lingon by candlelight
  vinter: {
    golv: '#e8eef3',
    vav: '#1e375a',
    linje: '#d3dde5',
    glodA: '#c9dcec',
    glodB: '#ecd2d4',
    tavla: '#d3e1ec',
    accent: '#a3343e',
    light: [205, 35],
    darkTurn: 42,
    // wool, frost, ice, slate, frosted spruce, lingon, moss under snow
    dagar: [
      '#e0d8c9',
      '#d7e1ea',
      '#c8d8e8',
      '#d0d7e3',
      '#c7dcd6',
      '#e8cdd1',
      '#d2dbc8',
    ],
  },
};

const seasonVars = (c: SeasonColors) => `
      --cocoso-season-golv: ${c.golv};
      --cocoso-season-vav: ${c.vav};
      --cocoso-season-glod-a: ${c.glodA};
      --cocoso-season-glod-b: ${c.glodB};
      --cocoso-season-tavla: ${c.tavla};
      --cocoso-season-accent: ${c.accent};
      --cocoso-linje: ${c.linje};
${c.dagar
  .map((tone, day) => `      --cocoso-season-dag-${day}: ${tone};`)
  .join('\n')}`;

/**
 * Create a CSS string for the given theme.
 * Shared between SSR + client.
 */
export const getGlobalStyles = (
  theme: any,
  season: Season = getSeason()
): string => {
  const colors = SEASON_COLORS[season] || SEASON_COLORS.var;
  // The light shades (50–400) are the season's; the dark ones (500–900),
  // used for text, buttons and details, the theme's own hue turned a
  // little with the season. 500 is the lightest shade white text still
  // reads on (WCAG 2.1 AA).
  const [hue, saturation] = colors.light;
  const themeHue = Number(theme?.hue) || 220;
  const accentHue = (Number(theme?.accentHue) || themeHue) + colors.darkTurn;
  const accentSaturation =
    Number(theme?.accentSaturation) || Number(theme?.saturation) || 80;
  const variant = theme?.variant;
  const isGray = variant === 'gray';
  const bodyFontDefinition = `${
    theme?.body?.fontFamily?.replace(/\+/g, ' ') || 'Raleway'
  }, sans-serif`;

  return `
    :root {
      --cocoso-colors-theme-: white;
      --cocoso-colors-theme-50: ${
        isGray ? 'rgb(250, 247, 245)' : getColor(hue, '97', saturation)
      };
      --cocoso-colors-theme-100: ${
        isGray ? 'rgb(240, 235, 230)' : getColor(hue, '92', saturation)
      };
      --cocoso-colors-theme-200: ${
        isGray ? 'rgb(228, 222, 218)' : getColor(hue, '85', saturation)
      };
      --cocoso-colors-theme-300: ${
        isGray ? 'rgb(125, 120, 115)' : getColor(hue, '75', saturation)
      };
      --cocoso-colors-theme-400: ${
        isGray ? 'rgb(105, 100, 95)' : getColor(hue, '65', saturation)
      };
      --cocoso-colors-theme-500: ${
        isGray ? 'rgb(88, 80, 75)' : getColor(accentHue, '33', accentSaturation)
      };
      --cocoso-colors-theme-600: ${
        isGray ? 'rgb(78, 70, 65)' : getColor(accentHue, '27', accentSaturation)
      };
      --cocoso-colors-theme-700: ${
        isGray ? 'rgb(68, 60, 52)' : getColor(accentHue, '20', accentSaturation)
      };
      --cocoso-colors-theme-800: ${
        isGray ? 'rgb(48, 40, 32)' : getColor(accentHue, '12', accentSaturation)
      };
      --cocoso-colors-theme-900: ${
        isGray ? 'rgb(25, 20, 15)' : getColor(accentHue, '8', accentSaturation)
      };

      --cocoso-border-color: ${theme?.body?.borderColor || 'transparent'};
      --cocoso-border-radius: ${theme?.body?.borderRadius || '0'};
      --cocoso-border-style: ${theme?.body?.borderStyle || 'solid'};
      --cocoso-border-width: ${theme?.body?.borderWidth || '0px'};
      --cocoso-box-shadow: var(--cocoso-skugga);
      --cocoso-body-font-family: ${bodyFontDefinition};
${MATERIALS}
      --cocoso-season: ${season};
${seasonVars(colors)}
    }

    body {
      font-family: ${bodyFontDefinition};
    }
  `;
};

/**
 * CLIENT-SIDE: inject or update the <style id="global-theme"> tag.
 */
export const applyGlobalStyles = (theme: any, season?: Season) => {
  if (typeof document === 'undefined') return; // SSR safety

  const css = getGlobalStyles(theme, season);
  if (season) {
    document.documentElement.setAttribute('data-season', season);
  }

  let tag = document.getElementById('global-theme') as HTMLStyleElement | null;
  if (!tag) {
    tag = document.createElement('style');
    tag.id = 'global-theme';
    document.head.appendChild(tag);
  }

  // Always overwrite completely for deterministic reactivity
  tag.innerHTML = css;
};

export const cocosoReactSelectAdapter = (base: any) => ({
  ...base,
  borderRadius: 'var(--cocoso-radius-falt)',
  borderColor: 'var(--cocoso-linje)',
  backgroundColor: 'var(--cocoso-papper)',
  ':hover': {
    borderColor: 'var(--cocoso-colors-theme-300)',
  },
  ':focus': {
    borderColor: 'var(--cocoso-colors-theme-500)',
  },
});
