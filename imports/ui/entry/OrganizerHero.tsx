import React from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';

import { styled } from '/stitches.config';
import { getImageUrl } from '/imports/ui/utils/imageHelper';

import { Chips, Meta, RichText, Title, WIDE, pictureOf } from './EntryHero';

// The card at the top of an organizer's page. Their picture is the card's
// ground: blurred large into a wash of its own colours, with the portrait
// sharp and round in soft rings on it, and who they are on a paper card of
// its own beside it (under it on a narrow screen).

const Card = styled('header', {
  borderRadius: '24px',
  boxShadow: 'var(--cocoso-skugga)',
  display: 'grid',
  isolation: 'isolate',
  margin: '0 auto 2rem',
  maxWidth: '980px',
  overflow: 'hidden',
  padding: '0 0.75rem 0.75rem',
  position: 'relative',
  [WIDE]: {
    alignItems: 'center',
    gridTemplateColumns: '300px minmax(0, 1fr)',
    padding: '1rem 1rem 1rem 0',
  },
});

// The picture blurred into a wash of its own colours, tinted with the
// theme taken from it, so it never fights the portrait.
const Wash = styled('div', {
  background:
    'linear-gradient(135deg, var(--cocoso-colors-theme-200), var(--cocoso-colors-theme-400))',
  inset: 0,
  overflow: 'hidden',
  position: 'absolute',
  zIndex: -1,
  '& > i': {
    backgroundPosition: 'center',
    backgroundSize: 'cover',
    filter: 'blur(30px) saturate(1.35)',
    inset: '-60px',
    opacity: 0.8,
    position: 'absolute',
  },
  '&::after': {
    background:
      'linear-gradient(160deg, color-mix(in srgb, var(--cocoso-colors-theme-100) 30%, transparent), color-mix(in srgb, var(--cocoso-colors-theme-300) 40%, transparent))',
    content: '""',
    inset: 0,
    position: 'absolute',
  },
});

const Side = styled('div', {
  alignItems: 'center',
  display: 'flex',
  justifyContent: 'center',
  padding: '2.75rem 1rem 2.5rem',
  [WIDE]: { padding: '2.5rem 1.5rem' },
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
  flex: 'none',
  position: 'relative',
  width: '160px',
  [WIDE]: { width: '200px' },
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
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '18px',
  boxShadow: '0 18px 40px -26px rgba(20, 20, 20, 0.45)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  minWidth: 0,
  padding: '1.5rem 1.25rem 1.75rem',
  [WIDE]: { padding: '2rem 2.25rem 2.25rem' },
  [`& ${Title}`]: { color: 'var(--cocoso-colors-theme-900)' },
});

interface OrganizerHeroProps {
  name: string;
  src?: string | null;
  seed?: string;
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
  chips,
  meta,
  html,
  children,
}: OrganizerHeroProps) {
  const washUrl = src ? getImageUrl(src, 'small') || src : null;
  return (
    <Card>
      <Wash aria-hidden>
        {washUrl && <i style={{ backgroundImage: `url("${washUrl}")` }} />}
      </Wash>
      <Side>
        <Portrait>{pictureOf({ src, alt: name, seed })}</Portrait>
      </Side>
      <About>
        <Title>{name}</Title>
        {chips && <Chips>{chips}</Chips>}
        {meta && <Meta>{meta}</Meta>}
        {html && (
          <RichText className="text-content">
            {HTMLReactParser(DOMPurify.sanitize(html))}
          </RichText>
        )}
        {children}
      </About>
    </Card>
  );
}
