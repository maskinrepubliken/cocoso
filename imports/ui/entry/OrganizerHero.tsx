import React from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';

import { styled } from '/stitches.config';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { LightboxProvider } from '/imports/ui/generic/Lightbox';

import { Chips, Meta, RichText, Title, WIDE, pictureOf } from './EntryHero';

// The top of an organizer's page, made like the start page's hero: a band
// the width of the screen that starts under the menu, the floor with its
// two glows and woven grid, fading into the page at the bottom. Their
// picture is part of that ground: blurred large into a glow of its own
// colours behind the portrait, which sits sharp and round in soft rings
// and opens whole in the lightbox. Beside it the name straight
// on the ground, and what they do and how to reach them on a paper card.

// As the start page's hero: under the floating menu
const HOME = '@media (min-width: 960px)';

// Fading into the page at the bottom, the glow around the portrait too
const FADE =
  'linear-gradient(180deg, #000 calc(100% - 72px), transparent 100%)';

const Band = styled('div', {
  isolation: 'isolate',
  maskImage: FADE,
  WebkitMaskImage: FADE,
  marginTop: '-104px',
  overflow: 'hidden',
  paddingTop: '112px',
  position: 'relative',
  [HOME]: { marginTop: '-56px', paddingTop: '64px' },
});

// The ground, as .home-hero in main.css: the glows in the picture's colours
const Ground = styled('div', {
  backgroundColor: 'var(--cocoso-season-golv)',
  backgroundImage: [
    'radial-gradient(circle at 88% 12%, var(--cocoso-season-glod-a), transparent 42%)',
    'radial-gradient(circle at 8% 100%, var(--cocoso-season-glod-b), transparent 40%)',
    'repeating-linear-gradient(0deg, color-mix(in srgb, var(--cocoso-colors-theme-700) 7%, transparent) 0 1px, transparent 1px 7px)',
    'repeating-linear-gradient(90deg, color-mix(in srgb, var(--cocoso-colors-theme-700) 7%, transparent) 0 1px, transparent 1px 7px)',
  ].join(', '),
  inset: 0,
  position: 'absolute',
  zIndex: -2,
});

const Inner = styled('div', {
  boxSizing: 'border-box',
  margin: '0 auto',
  maxWidth: '1180px',
  padding: '0 1rem 5.5rem',
  [WIDE]: { paddingBottom: '6rem' },
});

const Hero = styled('header', {
  display: 'grid',
  gap: '2.25rem',
  margin: '1.5rem auto 0',
  [WIDE]: {
    alignItems: 'center',
    gap: '3.5rem',
    gridTemplateColumns: '260px minmax(0, 1fr)',
    marginTop: '2rem',
  },
});

// Centred above the name on a narrow screen, beside it on a wide one
const Side = styled('div', {
  justifySelf: 'center',
  position: 'relative',
});

// The picture blurred into a soft round glow of its own colours around
// the portrait. No mask: a mask would cut the blur off at the box's edge.
const Glow = styled('i', {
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
});

// The round portrait in rings of paper and of its own lightest shades
const Portrait = styled('div', {
  aspectRatio: '1 / 1',
  background: 'var(--cocoso-papper)',
  borderRadius: '50%',
  boxShadow: [
    '0 0 0 8px color-mix(in srgb, var(--cocoso-papper) 85%, transparent)',
    '0 0 0 20px color-mix(in srgb, var(--cocoso-colors-theme-100) 55%, transparent)',
    '0 0 0 34px color-mix(in srgb, var(--cocoso-colors-theme-50) 30%, transparent)',
    '0 30px 60px -24px rgba(20, 20, 20, 0.5)',
  ].join(', '),
  position: 'relative',
  width: '140px',
  [WIDE]: { width: '210px' },
  '& > *': {
    borderRadius: '50%',
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    overflow: 'hidden',
    width: '100%',
  },
  '& img': { height: '100%', objectFit: 'cover', width: '100%' },
});

const About = styled('div', {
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

// What they do and how to reach them
const Card = styled('div', {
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

interface OrganizerHeroProps {
  name: string;
  src?: string | null;
  seed?: string;
  // The back link and share button, at the top of the band
  topBar?: React.ReactNode;
  chips?: React.ReactNode;
  meta?: React.ReactNode;
  // Sanitized and rendered as the body text.
  html?: string;
  children?: React.ReactNode;
}

export default function OrganizerHero({
  name,
  src,
  seed,
  topBar,
  chips,
  meta,
  html,
  children,
}: OrganizerHeroProps) {
  const glowUrl = src ? getImageUrl(src, 'small') || src : null;
  return (
    <LightboxProvider alt={name} images={[src]}>
      <Band>
        <Ground aria-hidden />
        <Inner>
          {topBar}
          <Hero>
            <Side>
              {glowUrl && (
                <Glow
                  aria-hidden
                  style={{ backgroundImage: `url("${glowUrl}")` }}
                />
              )}
              <Portrait>{pictureOf({ src, alt: name, seed })}</Portrait>
            </Side>
            <About>
              <Title>{name}</Title>
              {chips && <Chips>{chips}</Chips>}
              {(meta || html || children) && (
                <Card>
                  {meta && <Meta>{meta}</Meta>}
                  {html && (
                    <RichText className="text-content">
                      {HTMLReactParser(DOMPurify.sanitize(html))}
                    </RichText>
                  )}
                  {children}
                </Card>
              )}
            </About>
          </Hero>
        </Inner>
      </Band>
    </LightboxProvider>
  );
}
