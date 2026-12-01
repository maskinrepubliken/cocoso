import {
  Outlet,
  useLocation,
  useParams,
  useRevalidator,
  useSearchParams,
} from 'react-router';
import React, { useEffect, useState } from 'react';
import HTMLReactParser from 'html-react-parser';
import DOMPurify from 'isomorphic-dompurify';
import { Trans, useTranslation } from 'react-i18next';
import { useAtomValue } from 'jotai';
import MailIcon from 'lucide-react/dist/esm/icons/mail';
import PhoneIcon from 'lucide-react/dist/esm/icons/phone';
import GlobeIcon from 'lucide-react/dist/esm/icons/globe';

import { Alert, Box, Center, Flex } from '/imports/ui/core';
import useOpenEntry from '/imports/ui/listing/useOpenEntry';
import SexyThumb from '/imports/ui/listing/SexyThumb';
import { displayName } from '/imports/ui/listing/UsersHybrid';
import Notice from '/imports/ui/generic/Notice';
import { currentUserAtom, locationsAtom, roleAtom } from '/imports/state';
import type { Site } from '/imports/ui/types';
import { sectionsOf, sitePath } from '/imports/api/_utils/paths';

import { styled } from '/stitches.config';

import EventCards from './EventCards';
import ResourceHybrid, {
  PartCards,
  PlaceCard,
  type ResourceHybridProps,
} from './ResourceHybrid';

import PictureColors from './PictureColors';
import OrganizerHero, {
  ORGANIZER_HERO_LAYOUTS,
  type OrganizerHeroLayout,
} from './OrganizerHero';
import {
  Actions,
  Chip,
  EntryColumn,
  EntryMeta,
  EntryPage,
  EntryTopBar,
  PillLink,
  SectionHead,
  plainText,
} from './EntryHero';

interface UserBio {
  bio?: string;
}

interface BioProps {
  user?: UserBio | null;
}

export function Bio({ user }: BioProps) {
  if (!user || !user.bio) {
    return null;
  }

  return (
    <Flex justify="center" mb="4">
      <Box
        className="text-content"
        p="4"
        w="100%"
        css={{
          backgroundColor: 'var(--cocoso-papper)',
          borderLeft: '4px solid var(--cocoso-tegel)',
          borderRadius: 'var(--cocoso-radius-kort)',
          boxShadow: 'var(--cocoso-skugga)',
          maxWidth: '480px',
        }}
      >
        {HTMLReactParser(DOMPurify.sanitize(user.bio))}
      </Box>
    </Flex>
  );
}

interface PublicContact {
  email?: string;
  phone?: string;
  website?: string;
}

// As wide as a place's page: the card and the sections use the page's
// full width, not the narrower column of other entry pages
const OrganizerPage = styled(EntryPage, {
  '& > header, & > section': { maxWidth: 'none' },
});

// The ways to reach them they chose to make public.
function ContactLinks({ contact }: { contact?: PublicContact | null }) {
  const [tc] = useTranslation('common');
  if (!contact || !(contact.email || contact.phone || contact.website)) {
    return null;
  }
  return (
    <Actions>
      {contact.email && (
        <PillLink
          href={`mailto:${contact.email}`}
          primary
          title={tc('people.email')}
        >
          <MailIcon aria-hidden />
          {contact.email}
        </PillLink>
      )}
      {contact.phone && (
        <PillLink href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>
          <PhoneIcon aria-hidden />
          {contact.phone}
        </PillLink>
      )}
      {contact.website && (
        <PillLink
          href={contact.website}
          rel="noopener noreferrer"
          target="_blank"
          title={tc('people.website')}
        >
          <GlobeIcon aria-hidden />
          {contact.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
        </PillLink>
      )}
    </Actions>
  );
}
interface Events {
  upcoming: any[];
  past: any[];
  // Only filled for the person themself and admins.
  archived?: any[];
}

type EventsView = 'past' | 'upcoming' | 'archived';

interface OrganizerEventsProps {
  events?: Events;
  name?: string;
}

// Everything they organize, upcoming first, shown like the events listing.
function OrganizerEvents({ events, name }: OrganizerEventsProps) {
  const [tc] = useTranslation('common');
  const locations = useAtomValue(locationsAtom);
  const upcoming = events?.upcoming || [];
  const past = events?.past || [];
  const archived = events?.archived || [];
  const [view, setView] = useState<EventsView>(
    upcoming.length === 0 && past.length > 0 ? 'past' : 'upcoming'
  );
  const openEntry = useOpenEntry('activities');

  if (upcoming.length === 0 && past.length === 0 && archived.length === 0) {
    return (
      <EntryColumn>
        <p className="empty-note">
          {tc('people.noEvents', { username: name })}
        </p>
      </EntryColumn>
    );
  }

  const locationNameOf = (item: any) =>
    locations.find((l) => l._id === item.locationId)?.name ||
    (item.isMunicipalityOnly ? tc('locations.municipalityOnlyShort') : null);

  // The same switch as the events listing, Tidigare and Kommande, with
  // Arkiverade first for the person themself and admins.
  const views: { key: EventsView; label: string }[] = [
    ...(archived.length > 0
      ? [{ key: 'archived' as EventsView, label: tc('labels.archived') }]
      : []),
    { key: 'past', label: tc('labels.past') },
    { key: 'upcoming', label: tc('labels.upcoming') },
  ];

  const items =
    view === 'past' ? past : view === 'archived' ? archived : upcoming;
  const showPast = view !== 'upcoming';

  return (
    <EntryColumn>
      <SectionHead>
        <h2 className="entry-section-title">{tc('people.events')}</h2>
        <div className="seg" role="group">
          {views.map((option) => (
            <button
              key={option.key}
              type="button"
              className={`seg-button ${view === option.key ? 'is-active' : ''}`}
              aria-pressed={view === option.key}
              onClick={() => setView(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </SectionHead>

      {view === 'archived' && (
        <Center mb="4">
          <Notice>{tc('event.archived.onlyYou')}</Notice>
        </Center>
      )}

      {items.length === 0 && (
        <p className="empty-note">
          {tc(
            view === 'past'
              ? 'people.noPast'
              : view === 'archived'
              ? 'people.noArchived'
              : 'people.noUpcoming'
          )}
        </p>
      )}

      <EventCards>
        {items.map((item, index) => (
          <Box
            key={item._id}
            css={{ cursor: 'pointer' }}
            onClick={() => openEntry(item)}
          >
            <SexyThumb
              activity={item}
              index={index}
              showPast={showPast}
              tags={[locationNameOf(item)].filter(Boolean) as string[]}
            />
          </Box>
        ))}
      </EventCards>
    </EntryColumn>
  );
}

interface User {
  _id?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  avatar?: { src?: string };
  memberships?: Array<{ isOrganizer?: boolean; role?: string }>;
  publicContact?: PublicContact | null;
}

// The places an organizer is linked to (getPlacesOfOrganizer): one shown
// whole, the rest as small cards
interface OrganizerPlaces {
  main: ResourceHybridProps['resource'] | null;
  others: { _id: string; label: string; images?: string[] }[];
}

export interface UserHybridProps {
  events?: Events;
  places?: OrganizerPlaces;
  user: User | null;
  siteDoc: Site;
}

// An organizer's page, in the colours of their picture: a card with it, who they are and how to
// reach them, then the events they organize.
export default function UserHybrid({
  events,
  places,
  user,
  siteDoc,
}: UserHybridProps) {
  const { workId, slug, usernameSlug } = useParams<{
    workId?: string;
    slug?: string;
    usernameSlug?: string;
  }>();
  const { pathname } = useLocation();
  const [tc] = useTranslation('common');
  const currentUser = useAtomValue(currentUserAtom);
  const role = useAtomValue(roleAtom);
  const revalidator = useRevalidator();
  // ?hero=halo or centered: try the other layouts of the card
  const [searchParams] = useSearchParams();
  const heroParam = searchParams.get('hero') as OrganizerHeroLayout;
  const heroLayout = ORGANIZER_HERO_LAYOUTS.includes(heroParam)
    ? heroParam
    : 'cover';

  // The server renders the page for an anonymous visitor, without the
  // archived events; fetch again once we know this is the person or an admin.
  const seesArchived = Boolean(
    user && currentUser && (role === 'admin' || currentUser._id === user._id)
  );
  useEffect(() => {
    if (seesArchived) {
      revalidator.revalidate();
    }
  }, [seesArchived, user?._id]);

  // One's own hidden profile: the server, rendering for an anonymous
  // visitor, found nobody. Ask again as the person, and show nothing
  // rather than "not found" until the answer is in.
  const isOwnHidden =
    !user &&
    Boolean(currentUser?.username) &&
    currentUser?.username === (usernameSlug || slug)?.replace(/^@/, '');
  const [askedAsSelf, setAskedAsSelf] = useState(false);
  useEffect(() => {
    if (isOwnHidden) {
      Promise.resolve(revalidator.revalidate()).finally(() =>
        setAskedAsSelf(true)
      );
    }
  }, [isOwnHidden]);

  if (isOwnHidden && !askedAsSelf) {
    return null;
  }

  if (!user) {
    return (
      <Center p="8">
        <Alert
          message={
            <Trans i18nKey="accounts:profile.message.notfound">
              User with this username within this organization not found, or
              chose to hide their profile
            </Trans>
          }
        />
      </Center>
    );
  }

  if (workId) {
    return <Outlet />;
  }

  const menu = siteDoc?.settings?.menu;
  const people = menu?.find((item) => item.name === 'people');
  // Listed among the organizers: those made one, and admins
  const isOrganizer = user.memberships?.some(
    (m) => m.isOrganizer || m.role === 'admin'
  );
  const name = displayName(user);
  const upcomingCount = events?.upcoming?.length || 0;

  // Groups and works still have their own pages under the profile.
  const showsSubPage = sectionsOf(pathname).some((section) =>
    ['groups', 'works'].includes(section)
  );

  // The whole page in the colours of their picture
  return (
    <PictureColors src={user.avatar?.src}>
      <OrganizerPage>
        <EntryMeta
          description={plainText(user.bio)}
          image={user.avatar?.src}
          path={`/@${user.username}`}
          title={name}
          type="profile"
          profile={{
            username: user.username,
            firstName: user.firstName,
            lastName: user.lastName,
          }}
        />

        <EntryTopBar
          backLink={
            people?.isVisible
              ? { label: people.label, value: sitePath('people') }
              : undefined
          }
        />

        <OrganizerHero
          chips={
            isOrganizer ? <Chip accent>{tc('people.organizer')}</Chip> : null
          }
          html={user.bio}
          layout={heroLayout}
          meta={
            upcomingCount > 0 ? (
              <span>{tc('people.upcoming', { count: upcomingCount })}</span>
            ) : null
          }
          name={name}
          seed={user._id || user.username}
          src={user.avatar?.src}
        >
          <ContactLinks contact={user.publicContact} />
        </OrganizerHero>

        {showsSubPage ? (
          <Center mb="12">
            <Box css={{ maxWidth: '600px' }} w="100%">
              <Outlet />
            </Box>
          </Center>
        ) : (
          <>
            <OrganizerEvents events={events} name={name} />
            {/* Last, the place they are at: its own page's cards */}
            {places?.main && (
              <ResourceHybrid
                embedded
                resource={places.main}
                siteDoc={siteDoc}
              />
            )}
            {places?.others?.length ? (
              <EntryColumn>
                {/* The places they look after or are booked through */}
                <SectionHead>
                  <h2>{tc('people.places')}</h2>
                </SectionHead>
                <PartCards>
                  {places.others.map((place) => (
                    <PlaceCard
                      key={place._id}
                      place={place}
                      to={sitePath('resources', place._id)}
                    />
                  ))}
                </PartCards>
              </EntryColumn>
            ) : null}
          </>
        )}
      </OrganizerPage>
    </PictureColors>
  );
}
