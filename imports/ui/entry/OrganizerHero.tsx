import React from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';

import { styled } from '/stitches.config';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { LightboxProvider } from '/imports/ui/generic/Lightbox';

import { Chips, Meta, RichText, Title, WIDE, pictureOf } from './EntryHero';
import HeroBand, { BandCard, BandText, Glow } from './HeroBand';

// The top of an organizer's page, on the band (HeroBand). Their picture is
// part of that ground: blurred large into a glow of its own colours behind
// the portrait, which sits sharp and round in soft rings and opens whole in
// the lightbox. Beside it the name straight on the ground, and what they do
// and how to reach them on a paper card.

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
      <HeroBand topBar={topBar}>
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
          <BandText>
            <Title>{name}</Title>
            {chips && <Chips>{chips}</Chips>}
            {(meta || html || children) && (
              <BandCard>
                {meta && <Meta>{meta}</Meta>}
                {html && (
                  <RichText className="text-content">
                    {HTMLReactParser(DOMPurify.sanitize(html))}
                  </RichText>
                )}
                {children}
              </BandCard>
            )}
          </BandText>
        </Hero>
      </HeroBand>
    </LightboxProvider>
  );
}
