import React from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';

import { styled } from '/stitches.config';
import { getImageUrl } from '/imports/ui/utils/imageHelper';

import { Chips, Meta, RichText, Title, WIDE, pictureOf } from './EntryHero';

// The card at the top of an organizer's page. Their picture is the card's
// colour too: blurred large behind the card, and round and sharp in front.
// Three layouts to choose between:
// - cover: the blurred picture as a band across the top, the portrait
//   overlapping its lower edge, name and text beside it
// - halo: the blurred picture fading out from behind the portrait into the
//   paper, the portrait in soft rings in its own colours
// - centered: like cover, with everything centred under the portrait

export type OrganizerHeroLayout = 'cover' | 'halo' | 'centered';
export const ORGANIZER_HERO_LAYOUTS: OrganizerHeroLayout[] = [
  'cover',
  'halo',
  'centered',
];

const Card = styled('header', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '24px',
  boxShadow: 'var(--cocoso-skugga)',
  isolation: 'isolate',
  margin: '0 auto 2rem',
  maxWidth: '980px',
  overflow: 'hidden',
  position: 'relative',
  variants: {
    layout: {
      cover: {},
      centered: {},
      halo: {
        display: 'grid',
        [WIDE]: { gridTemplateColumns: '320px minmax(0, 1fr)' },
      },
    },
  },
});

// The picture blurred into a wash of its own colours, tinted with the
// theme taken from it, so it never fights the text.
const Wash = styled('div', {
  inset: 0,
  overflow: 'hidden',
  position: 'absolute',
  zIndex: -1,
  background:
    'linear-gradient(135deg, var(--cocoso-colors-theme-200), var(--cocoso-colors-theme-400))',
  '& > i': {
    backgroundPosition: 'center',
    backgroundSize: 'cover',
    filter: 'blur(28px) saturate(1.35)',
    inset: '-60px',
    opacity: 0.75,
    position: 'absolute',
  },
  '&::after': {
    background:
      'linear-gradient(180deg, color-mix(in srgb, var(--cocoso-colors-theme-100) 25%, transparent), color-mix(in srgb, var(--cocoso-colors-theme-300) 45%, transparent))',
    content: '""',
    inset: 0,
    position: 'absolute',
  },
  variants: {
    layout: {
      cover: {},
      centered: {},
      // Fading into the paper: to the right beside the text, downwards on
      // a narrow screen where the text is under the portrait
      halo: {
        maskImage: 'linear-gradient(180deg, black 30%, transparent 75%)',
        [WIDE]: {
          maskImage: 'linear-gradient(90deg, black 22%, transparent 62%)',
        },
      },
    },
  },
});

const Cover = styled('div', {
  height: '130px',
  position: 'relative',
  zIndex: 0,
  [WIDE]: { height: '170px' },
  variants: {
    tall: { true: { [WIDE]: { height: '190px' } } },
  },
});

// The round portrait: a paper ring lifting it off the wash, and a thin ring
// in the picture's own dark shade around that.
const Portrait = styled('div', {
  aspectRatio: '1 / 1',
  background: 'var(--cocoso-papper)',
  border: '6px solid var(--cocoso-papper)',
  borderRadius: '50%',
  boxShadow:
    '0 0 0 3px var(--cocoso-colors-theme-500), 0 22px 44px -22px rgba(20, 20, 20, 0.55)',
  boxSizing: 'border-box',
  flex: 'none',
  overflow: 'hidden',
  position: 'relative',
  width: '150px',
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
  variants: {
    layout: {
      cover: {},
      centered: {},
      halo: {
        border: 'none',
        boxShadow: [
          '0 0 0 8px color-mix(in srgb, var(--cocoso-papper) 85%, transparent)',
          '0 0 0 20px color-mix(in srgb, var(--cocoso-colors-theme-100) 55%, transparent)',
          '0 0 0 34px color-mix(in srgb, var(--cocoso-colors-theme-50) 35%, transparent)',
          '0 30px 60px -24px rgba(20, 20, 20, 0.5)',
        ].join(', '),
        overflow: 'visible',
        width: '160px',
        [WIDE]: { width: '210px' },
      },
    },
  },
});

const Body = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  padding: '0 1.25rem 1.75rem',
  [WIDE]: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: '2rem',
    padding: '0 2.25rem 2.25rem',
  },
  // The portrait half over the band, half on the paper
  [`& > ${Portrait}`]: {
    alignSelf: 'center',
    marginTop: '-75px',
    [WIDE]: { alignSelf: 'flex-start', marginTop: '-100px' },
  },
  variants: {
    centered: {
      true: {
        alignItems: 'center',
        [WIDE]: { alignItems: 'center', flexDirection: 'column', gap: 0 },
        [`& > ${Portrait}`]: {
          [WIDE]: { alignSelf: 'center', marginTop: '-100px' },
        },
      },
    },
  },
});

const Side = styled('div', {
  alignItems: 'center',
  display: 'flex',
  justifyContent: 'center',
  padding: '2.75rem 1rem 1rem',
  [WIDE]: { padding: '2.75rem 1.5rem' },
});

const About = styled('div', {
  display: 'flex',
  flex: 1,
  flexDirection: 'column',
  gap: '0.75rem',
  minWidth: 0,
  paddingTop: '1rem',
  [`& ${Title}`]: { color: 'var(--cocoso-colors-theme-900)' },
  variants: {
    layout: {
      cover: { [WIDE]: { paddingTop: '1.4rem' } },
      halo: {
        padding: '0.5rem 1.25rem 1.75rem',
        [WIDE]: { justifyContent: 'center', padding: '2.5rem 2.25rem' },
      },
      centered: {
        alignItems: 'center',
        textAlign: 'center',
        [`& ${RichText}`]: { marginInline: 'auto' },
        [`& ${Chips}, & > div`]: { justifyContent: 'center' },
      },
    },
  },
});

interface OrganizerHeroProps {
  layout?: OrganizerHeroLayout;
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
  layout = 'cover',
  name,
  src,
  seed,
  chips,
  meta,
  html,
  children,
}: OrganizerHeroProps) {
  const washUrl = src ? getImageUrl(src, 'small') || src : null;
  const wash = (
    <Wash aria-hidden layout={layout}>
      {washUrl && <i style={{ backgroundImage: `url("${washUrl}")` }} />}
    </Wash>
  );
  const portrait = (
    <Portrait layout={layout}>{pictureOf({ src, alt: name, seed })}</Portrait>
  );
  const about = (
    <About layout={layout}>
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
  );

  if (layout === 'halo') {
    return (
      <Card layout="halo">
        {wash}
        <Side>{portrait}</Side>
        {about}
      </Card>
    );
  }

  return (
    <Card layout={layout}>
      <Cover tall={layout === 'centered'}>{wash}</Cover>
      <Body centered={layout === 'centered'}>
        {portrait}
        {about}
      </Body>
    </Card>
  );
}
