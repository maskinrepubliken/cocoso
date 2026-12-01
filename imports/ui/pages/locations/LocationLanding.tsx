import { useAtomValue } from 'jotai';
import React, { useMemo } from 'react';
import { Link, useLoaderData } from 'react-router';
import { useTranslation } from 'react-i18next';

import { Box } from '/imports/ui/core';
import ComposablePageHybrid from '/imports/ui/entry/ComposablePageHybrid';
import SexyThumb from '/imports/ui/listing/SexyThumb';
import NewGridThumb from '/imports/ui/listing/NewGridThumb';
import GroupCard from '/imports/ui/listing/GroupCard';
import BookableChip from '/imports/ui/generic/BookableChip';
import { locationsAtom } from '/imports/state';
import { worldForLocation } from '/imports/ui/utils/locationPalette';
import { themeFromInk } from '/imports/ui/utils/picturePalette';
import LocationHero from '/imports/ui/entry/LocationHero';
import { usePageColors } from '/imports/ui/entry/PictureColors';
import { ShareButton } from '/imports/ui/entry/EntryHero';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { isMenuItemShown } from '/imports/api/_utils/features';
import { publicUrl } from '/imports/api/_utils/shared';
import { sitePath } from '/imports/api/_utils/paths';
import NotFoundPage from '/imports/ui/pages/NotFoundPage';
import { locationShareImageUrl } from '/imports/api/share/shareImage';
import ShareMeta, { shareText } from '/imports/ui/layout/ShareMeta';
import { placeStructuredData } from '/imports/ui/utils/structuredData';

// A section of the place page: its name (headings have no icons), and the
// way to the full listing kept on the same line at every width. The hero's
// links lead to it by its id.
function Section({
  id,
  title,
  seeAllTo,
  seeAllLabel,
  children,
}: {
  id: string;
  title: string;
  seeAllTo: string;
  seeAllLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section className="page-wrap landing-section" id={id}>
      <div className="landing-head">
        <h2 className="landing-title">{title}</h2>
        <Link className="landing-more" to={seeAllTo}>
          {seeAllLabel} <span aria-hidden="true">→</span>
        </Link>
      </div>
      {children}
    </section>
  );
}

export default function LocationLanding({ siteDoc }: { siteDoc: any }) {
  const { activities, composablePage, groups, location, resources } =
    (useLoaderData() as any) || {};
  const [tc] = useTranslation('common');
  const locations = useAtomValue(locationsAtom);
  const world = worldForLocation(locations, location?._id);
  // The whole page in the place's colour world, over the season's floor
  const theme = useMemo(
    () => (world ? themeFromInk(world.ink) : null),
    [world]
  );
  usePageColors(theme);

  if (!location) {
    return <NotFoundPage />;
  }

  const menu = siteDoc?.settings?.menu || [];
  const isVisible = (name: string) =>
    isMenuItemShown(menu.find((item: any) => item.name === name));
  const path = sitePath('locations', location.slug);
  // A section's listing, narrowed to this place
  const listingOf = (section: string) =>
    `${sitePath(section)}?ort=${location.slug}`;
  const heroImage = getImageUrl(location.images?.[0], 'full');
  const shareImage = locationShareImageUrl(location);
  // The postcard: the place's own pictures, else those of its venues
  const ownPictures = (location.images || [])
    .map((image: any) => getImageUrl(image, 'full'))
    .filter(Boolean);
  const pictures: string[] = ownPictures.length
    ? ownPictures
    : (resources || [])
        .map((resource: any) => getImageUrl(resource.images?.[0], 'full'))
        .filter(Boolean);

  // Only sections with something in them are shown
  const showsActivities = isVisible('activities') && activities?.length > 0;
  const showsResources = isVisible('resources') && resources?.length > 0;
  const showsGroups = isVisible('groups') && groups?.length > 0;
  const onward = [
    showsActivities && {
      label: tc('locations.landing.activities'),
      href: '#pa-gang',
    },
    showsResources && {
      label: tc('locations.landing.resources'),
      href: '#platser',
    },
    showsGroups && { label: tc('locations.landing.groups'), href: '#grupper' },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <Box>
      <LocationHero
        html={location.description}
        name={location.name}
        onward={onward}
        pictures={pictures}
        seed={location._id}
        topBar={
          <Box css={{ display: 'flex', justifyContent: 'flex-end' }}>
            <ShareButton />
          </Box>
        }
        world={world}
      />

      {composablePage?.isPublished && (
        <Box className="landing-section">
          <ComposablePageHybrid
            siteDoc={siteDoc}
            withMeta={false}
            composablePage={{
              ...composablePage,
              settings: { ...composablePage.settings, hideTitle: true },
            }}
          />
        </Box>
      )}

      {showsActivities && (
        <Section
          id="pa-gang"
          title={tc('locations.landing.activities')}
          seeAllTo={listingOf('activities')}
          seeAllLabel={tc('locations.landing.seeAll')}
        >
          <div className="card-grid card-grid-wide">
            {activities.map((activity: any, index: number) => (
              <Link
                key={activity._id}
                to={sitePath('activities', activity._id)}
              >
                <SexyThumb activity={activity} index={index} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {showsResources && (
        <Section
          id="platser"
          title={tc('locations.landing.resources')}
          seeAllTo={listingOf('resources')}
          seeAllLabel={tc('locations.landing.seeAll')}
        >
          <div className="card-grid">
            {resources.map((resource: any, index: number) => (
              <Link key={resource._id} to={sitePath('resources', resource._id)}>
                <NewGridThumb
                  badge={<BookableChip place={resource} />}
                  fixedImageHeight
                  imageUrl={
                    getImageUrl(resource.images?.[0], 'small') || undefined
                  }
                  index={index}
                  placeholderSeed={resource._id}
                  placeName={location.name}
                  title={resource.label}
                  world={world}
                />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {showsGroups && (
        <Section
          id="grupper"
          title={tc('locations.landing.groups')}
          seeAllTo={listingOf('groups')}
          seeAllLabel={tc('locations.landing.seeAll')}
        >
          <div className="card-grid">
            {groups.map((group: any, index: number) => (
              <Link key={group._id} to={sitePath('groups', group._id)}>
                <GroupCard group={group} index={index} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      <ShareMeta
        title={location.name}
        description={location.description}
        path={path}
        image={shareImage}
        generatedImage
        coordinates={location.coordinates}
        structuredData={placeStructuredData({
          name: location.name,
          description: shareText(location.description, 300),
          url: publicUrl(path),
          image: heroImage || shareImage,
          coordinates: location.coordinates,
        })}
      />
    </Box>
  );
}
