import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';
import { Trans } from 'react-i18next';
import LinkIcon from 'lucide-react/dist/esm/icons/link';

import { styled } from '/stitches.config';
import { Button } from '/imports/ui/core';
import PlaceholderImage from '/imports/ui/generic/PlaceholderImage';
import { LightboxTrigger } from '/imports/ui/generic/Lightbox';
import ShareMeta, { type ShareMetaProps } from '/imports/ui/layout/ShareMeta';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { track } from '/imports/ui/utils/stats';

import BackLink, { BackLinkData } from './BackLink';

// The parts of an entry page — an organizer, a förening, a place or a
// request: a card at the top with the picture on a green band and beside it
// what the entry is, then sections below in a column as wide as the card.

const WIDE_QUERY = '(min-width: 760px)';
export const WIDE = `@media ${WIDE_QUERY}`;
const NARROW = '@media (max-width: 759px)';

// How tall a filling picture grows beside the text on a wide screen
const FILLED_MAX = 440;

export const EntryPage = styled('div', {
  boxSizing: 'border-box',
  margin: '0 auto',
  maxWidth: '1180px',
  padding: '0 1rem 3rem',
  width: '100%',
});

const TopBar = styled('div', {
  alignItems: 'center',
  display: 'flex',
  justifyContent: 'space-between',
  marginBottom: '0.5rem',
});

const Hero = styled('header', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '20px',
  boxShadow: 'var(--cocoso-skugga)',
  display: 'grid',
  margin: '0 auto 2rem',
  maxWidth: '980px',
  overflow: 'hidden',
  [WIDE]: { gridTemplateColumns: '300px minmax(0, 1fr)' },
});

const Band = styled('div', {
  alignItems: 'center',
  // A filling picture (a place) covers the band edge to edge, at every
  // width: the band has no padding and the picture no frame. Beside a long
  // text the picture stops growing and sits at the top with paper under
  // it, rather than stretching into a thin strip down the whole card.
  '&:has(> [data-filled])': {
    alignItems: 'flex-start',
    background: 'var(--cocoso-papper)',
    padding: '0 !important',
  },
  // A framed picture on a narrow screen fills the top of the card instead
  // of sitting in a frame on a green band: one card, not a card in a card.
  [NARROW]: {
    '&:has(> [data-framed])': { padding: 0 },
    '& > [data-framed]': {
      aspectRatio: '16 / 10',
      borderRadius: 0,
      boxShadow: 'none',
      maxWidth: 'none',
      padding: 0,
    },
    '& > [data-framed] > *': { borderRadius: 0 },
  },
  background:
    'linear-gradient(160deg, var(--cocoso-colors-theme-100), var(--cocoso-colors-theme-200))',
  display: 'flex',
  justifyContent: 'center',
  padding: '1.75rem 1rem',
  [WIDE]: { padding: '2rem 1.5rem' },
});

// The rest of a long text, in a card of its own right under the top one
const More = styled('section', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '20px',
  boxShadow: 'var(--cocoso-skugga)',
  margin: '-1rem auto 2rem',
  maxWidth: '980px',
  padding: '1.5rem 1.25rem 1.75rem',
  [WIDE]: { padding: '2rem 2.25rem 2.25rem' },
});

const About = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  padding: '1.5rem 1.25rem 1.75rem',
  [WIDE]: { padding: '2rem 2.25rem 2.25rem' },
});

// A person's portrait: the same plain dark green ring as on the organizer
// listing, a border on the circle itself, so no pale hairline shows
// between ring and picture.
const Round = styled('div', {
  aspectRatio: '1 / 1',
  background: 'var(--cocoso-colors-theme-700)',
  border: '5px solid var(--cocoso-colors-theme-700)',
  borderRadius: '50%',
  boxShadow: 'var(--cocoso-skugga)',
  boxSizing: 'border-box',
  overflow: 'hidden',
  padding: 0,
  width: '160px',
  [WIDE]: { width: '220px' },
  '& > *': {
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    overflow: 'hidden',
    width: '100%',
  },
});

const Framed = styled('div', {
  aspectRatio: '4 / 3',
  background: 'var(--cocoso-colors-theme-700)',
  borderRadius: '18px',
  boxShadow: '0 14px 30px -18px rgba(20, 50, 20, 0.7)',
  overflow: 'hidden',
  padding: '5px',
  width: '100%',
  maxWidth: '320px',
  [WIDE]: { maxWidth: 'none' },
  '& > *': {
    borderRadius: '13px',
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    overflow: 'hidden',
    width: '100%',
  },
});

const Filled = styled('div', {
  aspectRatio: '16 / 10',
  overflow: 'hidden',
  width: '100%',
  [WIDE]: { aspectRatio: 'auto', height: '100%', maxHeight: `${FILLED_MAX}px` },
  '& > *': {
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    width: '100%',
  },
});

const IconCircle = styled('div', {
  alignItems: 'center',
  borderRadius: '50%',
  boxShadow: '0 14px 30px -18px rgba(20, 50, 20, 0.7)',
  color: 'var(--cocoso-colors-theme-800)',
  display: 'flex',
  height: '140px',
  justifyContent: 'center',
  width: '140px',
  [WIDE]: { height: '180px', width: '180px' },
  '& svg': { height: '42%', width: '42%' },
});

export const Chips = styled('div', {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.4rem',
});

// The small labels under an entry's title, in the orttag's shape: a paper
// island with a soft shadow and, when there is an icon, the icon in a
// small round mark on the left. The accent kind ("Förening", "Arrangör") has
// its mark and text in tegel.
export const Chip = styled('span', {
  alignItems: 'center',
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '999px',
  boxShadow: 'var(--cocoso-skugga)',
  color: 'var(--cocoso-colors-theme-700)',
  display: 'inline-flex',
  fontFamily: 'var(--cocoso-font-ui)',
  fontSize: '12px',
  fontWeight: 600,
  gap: '6px',
  height: '26px',
  lineHeight: 1,
  padding: '0 10px',
  whiteSpace: 'nowrap',
  '&:has(> svg)': { paddingLeft: '4px' },
  '& > svg': {
    backgroundColor: 'var(--cocoso-colors-theme-100)',
    borderRadius: '999px',
    boxSizing: 'border-box',
    color: 'var(--cocoso-colors-theme-700)',
    flex: 'none',
    height: '18px',
    padding: '3px',
    width: '18px',
  },
  variants: {
    accent: {
      true: {
        color: 'var(--cocoso-tegel)',
        '& > svg': {
          backgroundColor: 'var(--cocoso-tegel)',
          color: 'white',
        },
      },
    },
  },
});

export const Title = styled('h1', {
  fontFamily: 'var(--cocoso-font-display)',
  fontSize: '2rem',
  fontVariationSettings: '"SOFT" 60',
  fontWeight: 600,
  lineHeight: 1.1,
  margin: 0,
  [WIDE]: { fontSize: '2.5rem' },
});

const Subtitle = styled('p', {
  fontSize: '1.1rem',
  lineHeight: 1.4,
  margin: 0,
});

export const Meta = styled('p', {
  alignItems: 'center',
  color: 'var(--cocoso-mylla-soft)',
  display: 'flex',
  flexWrap: 'wrap',
  fontSize: '0.95rem',
  gap: '0.35rem 1rem',
  margin: 0,
  '& span': { alignItems: 'center', display: 'inline-flex', gap: '0.3rem' },
  '& svg': { height: '0.95rem', width: '0.95rem' },
});

export const RichText = styled('div', {
  lineHeight: 1.6,
  maxWidth: '62ch',
  '& p': { margin: '0 0 0.6rem' },
  '& p:last-child': { marginBottom: 0 },
  '& em': { color: 'var(--cocoso-mylla-soft)', fontSize: '0.82rem' },
});

export const Actions = styled('div', {
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
  marginTop: '0.25rem',
});

export const PillLink = styled('a', {
  alignItems: 'center',
  border: '1.5px solid var(--cocoso-colors-theme-800)',
  borderRadius: '999px',
  color: 'var(--cocoso-colors-theme-800)',
  display: 'inline-flex',
  fontSize: '0.92rem',
  fontWeight: 600,
  gap: '0.45rem',
  maxWidth: '100%',
  overflowWrap: 'anywhere',
  padding: '0.45rem 0.95rem',
  textDecoration: 'none',
  transition: 'background-color 0.15s ease, color 0.15s ease',
  '& svg': { flexShrink: 0, height: '1rem', width: '1rem' },
  '&:hover': {
    backgroundColor: 'var(--cocoso-colors-theme-800)',
    color: 'white',
  },
  variants: {
    primary: {
      true: {
        backgroundColor: 'var(--cocoso-colors-theme-800)',
        color: 'white',
        '&:hover': { backgroundColor: 'var(--cocoso-colors-theme-900)' },
      },
    },
  },
});

// A column under the card, as wide as it.
export const EntryColumn = styled('section', {
  margin: '0 auto 2.5rem',
  maxWidth: '980px',
});

export const SectionHead = styled('div', {
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem 1.5rem',
  justifyContent: 'space-between',
  marginBottom: '1rem',
  '& h2': {
    fontFamily: 'var(--cocoso-font-display)',
    fontSize: '1.6rem',
    fontVariationSettings: '"SOFT" 60',
    fontWeight: 600,
    margin: 0,
  },
});

// A white panel for a section's content.
export const Panel = styled('div', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: '16px',
  boxShadow: 'var(--cocoso-skugga)',
  padding: '1.25rem 1.5rem',
  wordBreak: 'break-word',
});

const Gallery = styled('div', {
  display: 'grid',
  gap: '0.75rem',
  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
  '& img': {
    aspectRatio: '4 / 3',
    borderRadius: '14px',
    boxShadow: 'var(--cocoso-skugga)',
    display: 'block',
    objectFit: 'cover',
    width: '100%',
  },
});

export function ShareButton() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    track('share');
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button
      leftIcon={<LinkIcon />}
      size="lg"
      variant="ghost"
      css={{ fontWeight: 'normal' }}
      onClick={copy}
    >
      {copied ? (
        <Trans i18nKey="actions.copied" ns="common" />
      ) : (
        <Trans i18nKey="actions.share" ns="common" />
      )}
    </Button>
  );
}

export function EntryTopBar({ backLink }: { backLink?: BackLinkData | null }) {
  return (
    <TopBar>
      <BackLink backLink={backLink} />
      <ShareButton />
    </TopBar>
  );
}

export const plainText = (html?: string) =>
  (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

type EntryMetaProps = Omit<ShareMetaProps, 'image'> & { image?: string };

// What the page says about itself to browsers and link previews.
export function EntryMeta({
  description = '',
  type = 'article',
  ...rest
}: EntryMetaProps) {
  return <ShareMeta description={description} type={type} {...rest} />;
}

interface PictureProps {
  src?: string | null;
  alt?: string;
  seed?: string;
}

// The entry's main picture; inside a LightboxProvider it opens large on a
// click, marked with the count when the page has more than one.
export const pictureOf = ({ src, alt, seed }: PictureProps) => {
  const url = src ? getImageUrl(src, 'medium') || src : null;
  return url ? (
    <LightboxTrigger showCount src={src}>
      <img alt={alt || ''} src={url} />
    </LightboxTrigger>
  ) : (
    <PlaceholderImage seed={seed || alt || 'entry'} />
  );
};

export function RoundPicture(props: PictureProps) {
  return <Round>{pictureOf(props)}</Round>;
}

export function FramedPicture(props: PictureProps) {
  return <Framed data-framed="">{pictureOf(props)}</Framed>;
}

// The picture filling the whole picture area of the card, no frame
export function FilledPicture(props: PictureProps) {
  return <Filled data-filled="">{pictureOf(props)}</Filled>;
}

export function IconPicture({
  icon: Icon,
  color,
}: {
  icon: React.ComponentType<any>;
  color?: string;
}) {
  return (
    <IconCircle css={{ background: color || 'var(--cocoso-papper)' }}>
      <Icon aria-hidden />
    </IconCircle>
  );
}

// Every picture after the first, which the card already shows.
export function MorePictures({
  images,
  alt,
}: {
  images?: string[];
  alt?: string;
}) {
  const rest = (images || []).slice(1).filter(Boolean);
  if (rest.length === 0) {
    return null;
  }
  return (
    <Gallery>
      {rest.map((src) => (
        <LightboxTrigger key={src} src={src}>
          <img
            alt={alt || ''}
            loading="lazy"
            src={getImageUrl(src, 'medium') || src}
          />
        </LightboxTrigger>
      ))}
    </Gallery>
  );
}

const BLOCKS = new Set([
  'blockquote',
  'div',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'ol',
  'p',
  'pre',
  'table',
  'ul',
]);

// The text's paragraphs: each block element on its own, and loose text and
// inline elements between them gathered into one.
const paragraphsOf = (html: string): React.ReactNode[][] => {
  const parsed = HTMLReactParser(DOMPurify.sanitize(html));
  const nodes = Array.isArray(parsed) ? parsed : [parsed];
  const paragraphs: React.ReactNode[][] = [];
  let loose: React.ReactNode[] | null = null;
  nodes.forEach((node) => {
    if (typeof node === 'string' && !node.trim()) {
      return;
    }
    const type = React.isValidElement(node) ? node.type : null;
    if (typeof type === 'string' && BLOCKS.has(type)) {
      paragraphs.push([node]);
      loose = null;
    } else if (loose) {
      loose.push(node);
    } else {
      loose = [node];
      paragraphs.push(loose);
    }
  });
  return paragraphs;
};

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface EntryHeroProps {
  picture: React.ReactNode;
  chips?: React.ReactNode;
  title?: string;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  // Sanitized and rendered as the body text.
  html?: string;
  // On a wide screen, when the text has several paragraphs and makes the
  // card taller than its filling picture, only the first paragraph stays
  // beside the picture and the rest goes in a card of its own below.
  splitLongText?: boolean;
  children?: React.ReactNode;
}

export default function EntryHero({
  picture,
  chips,
  title,
  subtitle,
  meta,
  html,
  splitLongText,
  children,
}: EntryHeroProps) {
  const paragraphs = useMemo(() => (html ? paragraphsOf(html) : []), [html]);
  const splittable = Boolean(splitLongText) && paragraphs.length > 1;
  const heroRef = useRef<HTMLElement>(null);
  // The text the card is split for, so a changed text is measured anew
  const [splitFor, setSplitFor] = useState<string | null>(null);
  const split = splittable && splitFor === html;

  useBrowserLayoutEffect(() => {
    const hero = heroRef.current;
    if (!splittable || !hero) {
      return undefined;
    }
    const wide = window.matchMedia(WIDE_QUERY);
    // Only the whole text is measured: once split, the card stays split
    // while the screen is wide, so it does not flip back and forth.
    const measure = () => {
      if (!wide.matches) {
        setSplitFor(null);
      } else if (!hero.dataset.split && hero.offsetHeight > FILLED_MAX + 1) {
        setSplitFor(html || null);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    wide.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      wide.removeEventListener('change', measure);
    };
  }, [splittable, html]);

  const [first, ...rest] = paragraphs;

  return (
    <>
      <Hero data-split={split ? '' : undefined} ref={heroRef}>
        <Band>{picture}</Band>
        <About>
          <Title>{title}</Title>
          {chips && <Chips>{chips}</Chips>}
          {subtitle && <Subtitle>{subtitle}</Subtitle>}
          {meta && <Meta>{meta}</Meta>}
          {paragraphs.length > 0 && (
            <RichText className="text-content">
              {split ? first : paragraphs.flat()}
            </RichText>
          )}
          {children}
        </About>
      </Hero>
      {split && (
        <More>
          <RichText className="text-content">{rest.flat()}</RichText>
        </More>
      )}
    </>
  );
}
