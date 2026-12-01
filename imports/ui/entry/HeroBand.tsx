import React from 'react';

import { styled } from '/stitches.config';

import { RichText, Title, WIDE } from './EntryHero';

// The band at the top of an organizer's or a place's page, made like the
// start page's hero: as wide as the screen, starting under the floating
// menu, the floor with its two glows and woven grid, fading into the page
// at the bottom. OrganizerHero and LocationHero put their picture and text
// on it. A picture's glow is not cut off where the band ends: it flows on
// under the page below, which sits over it (BandFollower).

// As the start page's hero: under the floating menu
const HOME = '@media (min-width: 960px)';
const NARROW = '@media (max-width: 759px)';

// The ground fades into the page at the bottom
const FADE =
  'linear-gradient(180deg, #000 calc(100% - 72px), transparent 100%)';

// Clipped at the sides only, so a glow can flow on below the band
const Band = styled('div', {
  isolation: 'isolate',
  marginTop: '-104px',
  overflowX: 'clip',
  paddingTop: '112px',
  position: 'relative',
  [HOME]: { marginTop: '-56px', paddingTop: '64px' },
});

// The ground, as .home-hero in main.css, in the page's colours
const Ground = styled('div', {
  backgroundColor: 'var(--cocoso-season-golv)',
  backgroundImage: [
    'radial-gradient(circle at 88% 12%, var(--cocoso-season-glod-a), transparent 42%)',
    'radial-gradient(circle at 8% 100%, var(--cocoso-season-glod-b), transparent 40%)',
    'repeating-linear-gradient(0deg, color-mix(in srgb, var(--cocoso-colors-theme-700) 7%, transparent) 0 1px, transparent 1px 7px)',
    'repeating-linear-gradient(90deg, color-mix(in srgb, var(--cocoso-colors-theme-700) 7%, transparent) 0 1px, transparent 1px 7px)',
  ].join(', '),
  inset: 0,
  maskImage: FADE,
  position: 'absolute',
  WebkitMaskImage: FADE,
  zIndex: -2,
});

// What comes after the band: over a glow that flows on below it
export const BandFollower = styled('div', {
  position: 'relative',
  zIndex: 1,
});

const Inner = styled('div', {
  boxSizing: 'border-box',
  margin: '0 auto',
  maxWidth: '1180px',
  padding: '0 1rem 5.5rem',
  [WIDE]: { paddingBottom: '6rem' },
});

// A picture blurred into a soft glow of its own colours behind what is
// shown sharp on the band; the parent places it. No mask: a mask would cut
// the blur off at the box's edge. On a narrow screen, where the text is
// under the picture, it reaches down under the title.
export const Glow = styled('i', {
  backgroundPosition: 'center',
  backgroundSize: 'cover',
  borderRadius: '50%',
  filter: 'blur(48px) saturate(1.4)',
  height: '210%',
  left: '50%',
  opacity: 0.65,
  position: 'absolute',
  top: '50%',
  transform: 'translate(-50%, -50%)',
  width: '210%',
  zIndex: -1,
  [NARROW]: {
    height: '320%',
    transform: 'translate(-50%, -28%)',
    width: '260%',
  },
});

// The name and what follows it, straight on the band
export const BandText = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.85rem',
  minWidth: 0,
  [`& ${Title}`]: {
    color: 'var(--cocoso-colors-theme-800)',
    fontSize: 'clamp(2.2rem, 7vw, 3.6rem)',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    lineHeight: 1.02,
    textWrap: 'balance',
  },
});

// The paper card under the name: the text and the ways onwards
export const BandCard = styled('div', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '18px',
  boxShadow: 'var(--cocoso-skugga)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  marginTop: '0.4rem',
  padding: '1.25rem 1.25rem 1.4rem',
  [WIDE]: { padding: '1.5rem 1.75rem 1.75rem' },
  [`& ${RichText}`]: { fontSize: '1.05rem' },
});

export default function HeroBand({
  topBar,
  wash,
  children,
}: {
  // The back link and share button, at the top of the band
  topBar?: React.ReactNode;
  // The two glows in colours of their own, on the band only
  wash?: { a: string; b: string };
  children: React.ReactNode;
}) {
  return (
    <Band>
      <Ground
        aria-hidden
        style={
          wash
            ? ({
                '--cocoso-season-glod-a': wash.a,
                '--cocoso-season-glod-b': wash.b,
              } as React.CSSProperties)
            : undefined
        }
      />
      <Inner>
        {topBar}
        {children}
      </Inner>
    </Band>
  );
}
