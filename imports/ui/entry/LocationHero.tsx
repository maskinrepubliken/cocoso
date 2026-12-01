import React from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';
import { useTranslation } from 'react-i18next';

import { styled } from '/stitches.config';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import {
  LightboxProvider,
  LightboxTrigger,
} from '/imports/ui/generic/Lightbox';
import PlaceholderImage from '/imports/ui/generic/PlaceholderImage';
import Stamp from '/imports/ui/generic/Stamp';
import {
  worldShapeColors,
  type LocationWorld,
} from '/imports/ui/utils/locationPalette';

import { RichText, Title, WIDE } from './EntryHero';
import HeroBand, { BandCard, BandText, Glow } from './HeroBand';

// The top of a place's page, on the same band as an organizer's
// (HeroBand), with a character of its own: the place as a postcard. Its
// pictures (its own, or else those of its venues) sit in a paper frame,
// tilted a little, with "Greetings from …" on the paper and the place's
// stamp struck over the corner like a postmark. The pictures open in the
// lightbox. Beside it, as on the start page, "Welcome to" over the name,
// and the description on a paper card.

const Hero = styled('header', {
  display: 'grid',
  gap: '2.5rem',
  margin: '1.5rem auto 0',
  [WIDE]: {
    alignItems: 'center',
    gap: '4rem',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(300px, 440px)',
    marginTop: '2rem',
  },
});

// As .home-hero-eyebrow
const Eyebrow = styled('span', {
  color: 'var(--cocoso-season-accent)',
  fontFamily: 'var(--cocoso-font-ui)',
  fontSize: '13px',
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
});

// Over the text on a narrow screen, beside it on a wide one. The glow is
// beside the tilted card, not in it: the tilt makes a layer of its own,
// which would lift the glow over the text.
const Slot = styled('div', {
  justifySelf: 'center',
  maxWidth: '440px',
  order: -1,
  position: 'relative',
  width: 'calc(100% - 1.5rem)',
  [WIDE]: { order: 0, width: '100%' },
});

const Postcard = styled('div', {
  position: 'relative',
  transform: 'rotate(1.5deg)',
});

const Paper = styled('figure', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '14px',
  boxShadow:
    '0 2px 4px rgba(60, 40, 20, 0.08), 0 28px 50px -26px rgba(40, 30, 20, 0.55)',
  margin: 0,
  padding: '10px 10px 0',
});

// One picture fills the card; two side by side; three or more as one large
// and two stacked beside it.
const Photos = styled('div', {
  aspectRatio: '4 / 3',
  backgroundColor: 'var(--cocoso-colors-theme-100)',
  borderRadius: '8px',
  display: 'grid',
  gap: '4px',
  overflow: 'hidden',
  position: 'relative',
  '& > *': { minHeight: 0, minWidth: 0 },
  '& img, & svg': {
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    width: '100%',
  },
  '& .lightbox-trigger': { height: '100%', width: '100%' },
  variants: {
    count: {
      1: {},
      2: { gridTemplateColumns: '1fr 1fr' },
      3: {
        gridTemplateColumns: '2fr 1fr',
        gridTemplateRows: '1fr 1fr',
        '& > :first-child': { gridRow: '1 / span 2' },
      },
    },
  },
});

const Greeting = styled('figcaption', {
  color: 'var(--cocoso-colors-theme-700)',
  fontFamily: 'var(--cocoso-font-display)',
  fontSize: '1.05rem',
  fontStyle: 'italic',
  fontVariationSettings: '"SOFT" 100',
  padding: '0.7rem 0.4rem 0.85rem',
});

// The stamp struck over the top corner, as a postmark
const Postmark = styled('div', {
  position: 'absolute',
  right: '-14px',
  top: '-30px',
  transform: 'rotate(-12deg)',
  '& .stamp': {
    boxShadow:
      'inset 0 0 0 2.5px var(--stamp-ink), inset 0 0 0 7px var(--cocoso-papper), inset 0 0 0 8.5px var(--stamp-ink), 0 10px 24px -12px rgba(40, 30, 20, 0.55)',
  },
  [WIDE]: { right: '-34px', top: '-40px' },
});

// Ways on to the sections below, on the card
const Onward = styled('nav', {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
  '& a': {
    border: '1.5px solid var(--cocoso-colors-theme-800)',
    borderRadius: '999px',
    color: 'var(--cocoso-colors-theme-800)',
    fontSize: '0.92rem',
    fontWeight: 600,
    padding: '0.4rem 0.95rem',
    textDecoration: 'none',
    transition: 'background-color 0.15s ease, color 0.15s ease',
  },
  '& a:hover': {
    backgroundColor: 'var(--cocoso-colors-theme-800)',
    color: 'white',
  },
});

export interface LocationHeroProps {
  name: string;
  seed: string;
  world?: LocationWorld;
  // The place's own pictures first, else its venues'; at most three shown
  pictures: string[];
  // Sanitized and rendered as the body text.
  html?: string;
  // Links to the sections on the page: label and #anchor
  onward?: { label: string; href: string }[];
  topBar?: React.ReactNode;
}

export default function LocationHero({
  name,
  seed,
  world,
  pictures,
  html,
  onward,
  topBar,
}: LocationHeroProps) {
  const [tc] = useTranslation('common');
  const shown = pictures.slice(0, 3);
  const glowUrl = shown[0] ? getImageUrl(shown[0], 'small') : null;

  return (
    <LightboxProvider alt={name} images={pictures}>
      <HeroBand topBar={topBar}>
        <Hero>
          <BandText>
            <Eyebrow>{tc('home.hero.welcome')}</Eyebrow>
            <Title>{name}</Title>
            {(html || onward?.length) && (
              <BandCard>
                {html && (
                  <RichText className="text-content">
                    {HTMLReactParser(DOMPurify.sanitize(html))}
                  </RichText>
                )}
                {onward?.length ? (
                  <Onward>
                    {onward.map((link) => (
                      <a key={link.href} href={link.href}>
                        {link.label}
                      </a>
                    ))}
                  </Onward>
                ) : null}
              </BandCard>
            )}
          </BandText>

          <Slot>
            {glowUrl && (
              <Glow
                aria-hidden
                css={{ height: '135%', width: '135%' }}
                style={{ backgroundImage: `url("${glowUrl}")` }}
              />
            )}
            <Postcard>
              <Paper>
                <Photos count={Math.max(shown.length, 1) as 1 | 2 | 3}>
                  {shown.length ? (
                    shown.map((src) => (
                      <LightboxTrigger key={src} src={src}>
                        <img alt="" src={getImageUrl(src, 'medium') || src} />
                      </LightboxTrigger>
                    ))
                  ) : (
                    <PlaceholderImage
                      background={world?.from}
                      palette={world ? worldShapeColors(world) : undefined}
                      seed={seed}
                    />
                  )}
                </Photos>
                <Greeting>
                  {tc('locations.landing.greetings', { name })}
                </Greeting>
              </Paper>
              <Postmark>
                <Stamp name={name} size="lg" world={world} />
              </Postmark>
            </Postcard>
          </Slot>
        </Hero>
      </HeroBand>
    </LightboxProvider>
  );
}
