import crypto from 'crypto';
import { Meteor } from 'meteor/meteor';
import { check, Match } from 'meteor/check';
import dayjs from 'dayjs';

import Activities from '../activities/activity';
import { isOrganizerOf } from '../activities/activity.organizers';
import Resources from '../resources/resource';
import { ActivityFollows } from '../notifications/notification';
import { isAdmin } from '../users/user.roles';
import { sectionOf, sitePath } from '../_utils/paths';
import { PageStats, SourceStats, StatSalts, StatVisitors } from './stat';

const DAY = 'YYYY-MM-DD';
const KINDS = ['view', 'share', 'calendar', 'link'] as const;
type Kind = (typeof KINDS)[number];

// The sections whose pages are counted. Logging in, the admin area and
// addresses that lead nowhere are not.
const COUNTED = new Set([
  'activities',
  'calendar',
  'resources',
  'businesses',
  'people',
  'groups',
  'works',
  'cp',
  'locations',
  'search',
  'info',
  'about',
  'guide',
  'newsletters',
]);

// Programs that say what they are. Most never run the page's script and
// so never get here; these do.
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor/i;

interface Page {
  path: string;
  section: string;
  entryId?: string;
}

// What an address is counted as: its first two parts, so that everything
// below an event or a place counts as that event or place. An event opened
// from the calendar is the same event.
async function pageOf(pathname: string): Promise<Page | null> {
  const parts = pathname.split('/').filter(Boolean).slice(0, 2);
  if (parts.length === 0) {
    return { path: '/', section: 'home' };
  }
  if (parts.some((part) => part.length > 80)) {
    return null;
  }
  if (parts[0].startsWith('@')) {
    return { path: `/${parts.join('/')}`, section: 'people' };
  }
  const section = sectionOf(parts[0]);
  if (!COUNTED.has(section)) {
    return null;
  }
  const isEvent = section === 'activities' || section === 'calendar';
  if (isEvent && parts[1]) {
    const exists = await Activities.findOneAsync(
      { _id: parts[1] },
      { fields: { _id: 1 } }
    );
    return exists
      ? {
          path: sitePath('activities', parts[1]),
          section: 'activities',
          entryId: parts[1],
        }
      : null;
  }
  return { path: `/${parts.join('/')}`, section };
}

// Where no link was followed: the address typed, a bookmark, or an app
// that does not say where it is
const DIRECT = 'direct';

// The many addresses of one service, as one source
const KNOWN_SOURCES: [RegExp, string][] = [
  [
    /(^|\.)(facebook\.com|fb\.com|fb\.me|com\.facebook\.[a-z.]+)$/,
    'facebook.com',
  ],
  [/(^|\.)(instagram\.com|com\.instagram\.android)$/, 'instagram.com'],
  [
    /(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/,
    'google',
  ],
  [/(^|\.)bing\.com$/, 'bing.com'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo.com'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin.com'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x.com'],
];

// What the browser said the visit came from, as a source to count: a
// site's name without www, or the word a link was tagged with
// (?utm_source=nyhetsbrev). Anything else is no source at all.
function sourceOf(from: string): string | null {
  const name = from.trim().toLowerCase();
  if (!name) {
    return DIRECT;
  }
  if (!/^[a-z0-9åäö._-]{1,60}$/.test(name)) {
    return null;
  }
  const host = name.replace(/^(www|m|l|lm|mobile)\./, '');
  return KNOWN_SOURCES.find(([pattern]) => pattern.test(host))?.[1] || host;
}

let salt: { day: string; value: Promise<string> } | undefined;

// The day's salt: made when the day's first visitor comes, shared by every
// restart that day, deleted by the database two days later.
function saltOf(day: string): Promise<string> {
  if (salt?.day !== day) {
    salt = {
      day,
      value: (async () => {
        const value = crypto.randomBytes(32).toString('base64url');
        try {
          await StatSalts.insertAsync({
            _id: day,
            value,
            createdAt: new Date(),
          });
          return value;
        } catch {
          // Made already, before a restart: that one is the day's
          const existing = await StatSalts.findOneAsync({ _id: day });
          return existing?.value || value;
        }
      })(),
    };
  }
  return salt.value;
}

// True the first time today this visitor is seen at this key
async function isNewVisitor(visitor: string, key: string): Promise<boolean> {
  try {
    await StatVisitors.insertAsync({
      _id: `${visitor}:${key}`,
      createdAt: new Date(),
    });
    return true;
  } catch {
    return false;
  }
}

const count = (day: string, page: Page, inc: Record<string, number>) =>
  PageStats.upsertAsync(
    { _id: `${day}:${page.path}` },
    { $setOnInsert: { day, ...page }, $inc: inc }
  );

const SITE: Page = { path: '*', section: '*' };

const aggregateSources = <T>(pipeline: object[]): Promise<T[]> =>
  SourceStats.rawCollection().aggregate(pipeline).toArray() as Promise<T[]>;

// The names of the events and places among these pages, by path
async function titlesOf(paths: string[]): Promise<Record<string, string>> {
  const ids = paths.map((path) => path.split('/')[2]).filter(Boolean);
  if (ids.length === 0) {
    return {};
  }
  const [activities, places] = await Promise.all([
    Activities.find(
      { _id: { $in: ids } },
      { fields: { title: 1 } }
    ).fetchAsync(),
    Resources.find(
      { _id: { $in: ids } },
      { fields: { label: 1 } }
    ).fetchAsync(),
  ]);
  const byId = new Map<string, string>([
    ...(activities as any[]).map((each): [string, string] => [
      each._id,
      each.title,
    ]),
    ...(places as any[]).map((each): [string, string] => [
      each._id,
      each.label,
    ]),
  ]);
  return Object.fromEntries(
    paths
      .map((path) => [path, byId.get(path.split('/')[2])])
      .filter(([, title]) => title)
  );
}

const sinceDay = (days: number) =>
  dayjs()
    .subtract(days - 1, 'day')
    .format(DAY);

const SUMS = {
  views: { $sum: '$views' },
  visitors: { $sum: '$visitors' },
  share: { $sum: '$share' },
  calendar: { $sum: '$calendar' },
  link: { $sum: '$link' },
};

interface Sums {
  views: number;
  visitors: number;
  share: number;
  calendar: number;
  link: number;
}

const NONE: Sums = { views: 0, visitors: 0, share: 0, calendar: 0, link: 0 };

const aggregate = <T>(pipeline: object[]): Promise<T[]> =>
  PageStats.rawCollection().aggregate(pipeline).toArray() as Promise<T[]>;

// Every day of the period, also those nobody came
function fillDays(
  days: number,
  rows: { day: string; views?: number; visitors?: number }[]
) {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, index) => {
    const day = dayjs()
      .subtract(days - 1 - index, 'day')
      .format(DAY);
    const row = byDay.get(day);
    return { day, views: row?.views || 0, visitors: row?.visitors || 0 };
  });
}

const peopleSignedUp = (activity: any): number =>
  (activity?.datesAndTimes || []).reduce(
    (sum: number, occurrence: any) =>
      sum +
      (occurrence.attendees || []).reduce(
        (people: number, attendee: any) =>
          people + (Number(attendee.numberOfPeople) || 1),
        0
      ),
    0
  );

const DaysPattern = Match.Where(
  (days: unknown) => days === 7 || days === 30 || days === 90 || days === 365
);

/**
 * How many times each event's page was opened in the last `days` days.
 * For other methods that list events to their organizers.
 */
export async function viewsOfActivities(
  activityIds: string[],
  days = 30
): Promise<Record<string, number>> {
  if (activityIds.length === 0) {
    return {};
  }
  const rows = await aggregate<{ _id: string; views: number }>([
    {
      $match: { entryId: { $in: activityIds }, day: { $gte: sinceDay(days) } },
    },
    { $group: { _id: '$entryId', views: { $sum: '$views' } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.views]));
}

Meteor.methods({
  // Called by the browser when a page has been opened, or something on it
  // pressed. Counts, and says nothing back: statistics must never get in a
  // visitor's way.
  // `from` comes with the first page of a visit only: the name of the site
  // a link was followed from, the link's utm_source, or '' for neither.
  async trackPage(pathname: string, kind: Kind = 'view', from?: string) {
    check(pathname, String);
    check(kind, Match.OneOf(...KINDS));
    check(from, Match.Maybe(String));
    this.unblock();

    const headers = this.connection?.httpHeaders || {};
    const userAgent = headers['user-agent'] || '';
    if (!this.connection || !userAgent || BOTS.test(userAgent)) {
      return;
    }
    if (pathname.length > 300 || !pathname.startsWith('/')) {
      return;
    }
    const page = await pageOf(pathname);
    if (!page) {
      return;
    }

    // Those who run the site, and an event's own organizers, are not its
    // audience
    const userId = this.userId;
    if (userId) {
      if (await isAdmin(userId)) {
        return;
      }
      if (page.entryId) {
        const activity = await Activities.findOneAsync(
          { _id: page.entryId },
          { fields: { authorId: 1, organizers: 1 } }
        );
        if (activity && isOrganizerOf(activity, userId)) {
          return;
        }
      }
    }

    const day = dayjs().format(DAY);
    if (kind !== 'view') {
      await count(day, page, { [kind]: 1 });
      return;
    }

    // Behind the proxy the connection's own address is the proxy's
    const ip =
      (headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      this.connection.clientAddress;
    const visitor = crypto
      .createHash('sha256')
      .update(`${await saltOf(day)}|${ip}|${userAgent}`)
      .digest('base64url')
      .slice(0, 22);

    const [newOnPage, newOnSite] = await Promise.all([
      isNewVisitor(visitor, page.path),
      isNewVisitor(visitor, SITE.path),
    ]);
    const source = typeof from === 'string' ? sourceOf(from) : null;
    await Promise.all([
      count(day, page, { views: 1, visitors: newOnPage ? 1 : 0 }),
      count(day, SITE, { views: 1, visitors: newOnSite ? 1 : 0 }),
      source &&
        SourceStats.upsertAsync(
          { _id: `${day}:${source}:${page.path}` },
          { $setOnInsert: { day, source, ...page }, $inc: { visits: 1 } }
        ),
    ]);
  },

  // The statistics page of the admin area
  async getSiteStats(days = 30) {
    check(days, DaysPattern);
    const user = await Meteor.userAsync();
    if (!user || !(await isAdmin(user._id))) {
      throw new Meteor.Error('not-allowed', 'Not allowed');
    }
    const since = { $gte: sinceDay(days) };
    const pages = { day: since, path: { $ne: SITE.path } };

    const [daily, sections, topPages, topEvents, sources, landings] =
      await Promise.all([
        PageStats.find(
          { day: since, path: SITE.path },
          { fields: { day: 1, views: 1, visitors: 1 } }
        ).fetchAsync(),
        aggregate<{ _id: string; views: number; visitors: number }>([
          { $match: pages },
          {
            $group: {
              _id: '$section',
              views: SUMS.views,
              visitors: SUMS.visitors,
            },
          },
          { $sort: { views: -1 } },
        ]),
        aggregate<{
          _id: string;
          section: string;
          views: number;
          visitors: number;
        }>([
          { $match: { ...pages, entryId: { $exists: false } } },
          {
            $group: {
              _id: '$path',
              section: { $first: '$section' },
              views: SUMS.views,
              visitors: SUMS.visitors,
            },
          },
          { $sort: { views: -1 } },
          { $limit: 20 },
        ]),
        aggregate<Sums & { _id: string }>([
          { $match: { ...pages, entryId: { $exists: true } } },
          { $group: { _id: '$entryId', ...SUMS } },
          { $sort: { views: -1 } },
          { $limit: 30 },
        ]),
        aggregateSources<{ _id: string; visits: number }>([
          { $match: { day: since } },
          { $group: { _id: '$source', visits: { $sum: '$visits' } } },
          { $sort: { visits: -1 } },
          { $limit: 20 },
        ]),
        aggregateSources<{ _id: string; visits: number }>([
          { $match: { day: since } },
          { $group: { _id: '$path', visits: { $sum: '$visits' } } },
          { $sort: { visits: -1 } },
          { $limit: 15 },
        ]),
      ]);

    const eventIds = topEvents.map((event) => event._id);
    const [activities, follows] = await Promise.all([
      Activities.find(
        { _id: { $in: eventIds } },
        { fields: { title: 1, 'datesAndTimes.attendees.numberOfPeople': 1 } }
      ).fetchAsync(),
      ActivityFollows.find(
        { activityId: { $in: eventIds } },
        { fields: { activityId: 1 } }
      ).fetchAsync(),
    ]);

    // An event's or a place's page is known by its id; show its name
    const titles = await titlesOf([
      ...topPages.map((page) => page._id),
      ...landings.map((page) => page._id),
    ]);

    const filled = fillDays(days, daily);
    return {
      days,
      daily: filled,
      views: filled.reduce((sum, row) => sum + row.views, 0),
      // Each day's visitors added up: someone who comes on two days is two
      visitors: filled.reduce((sum, row) => sum + row.visitors, 0),
      sections: sections.map(({ _id, ...rest }) => ({ section: _id, ...rest })),
      pages: topPages.map(({ _id, ...rest }) => ({
        path: _id,
        title: titles[_id],
        ...rest,
      })),
      // Where visits came from, and the pages they began on
      sources: sources.map(({ _id, visits }) => ({ source: _id, visits })),
      landings: landings.map(({ _id, visits }) => ({
        path: _id,
        title: titles[_id],
        visits,
      })),
      events: topEvents
        .map(({ _id, ...sums }) => {
          const activity = (activities as any[]).find(
            (each) => each._id === _id
          );
          return (
            activity && {
              activityId: _id,
              title: activity.title,
              ...sums,
              signedUp: peopleSignedUp(activity),
              followers: follows.filter((follow) => follow.activityId === _id)
                .length,
            }
          );
        })
        .filter(Boolean),
    };
  },

  // One event's numbers, for its organizers and the admins
  async getActivityStats(activityId: string) {
    check(activityId, String);
    const user = await Meteor.userAsync();
    const activity = (await Activities.findOneAsync(
      { _id: activityId },
      {
        fields: {
          authorId: 1,
          organizers: 1,
          'datesAndTimes.attendees.numberOfPeople': 1,
        },
      }
    )) as any;
    if (
      !user ||
      !activity ||
      !(isOrganizerOf(activity, user._id) || (await isAdmin(user._id)))
    ) {
      throw new Meteor.Error('not-allowed', 'Not allowed');
    }

    const days = 30;
    const [rows, [total], followers, sources] = await Promise.all([
      PageStats.find(
        { entryId: activityId, day: { $gte: sinceDay(days) } },
        { fields: { day: 1, views: 1, visitors: 1 } }
      ).fetchAsync(),
      aggregate<Sums>([
        { $match: { entryId: activityId } },
        { $group: { _id: null, ...SUMS } },
      ]),
      ActivityFollows.find({ activityId }).countAsync(),
      aggregateSources<{ _id: string; visits: number }>([
        { $match: { entryId: activityId } },
        { $group: { _id: '$source', visits: { $sum: '$visits' } } },
        { $sort: { visits: -1 } },
        { $limit: 6 },
      ]),
    ]);

    const { views, visitors, share, calendar, link } = total || NONE;
    return {
      days,
      daily: fillDays(days, rows),
      // Since the event was published, or since counting began
      views,
      visitors,
      share,
      calendar,
      link,
      followers,
      signedUp: peopleSignedUp(activity),
      // Visits that began on the event's page, by where they came from
      sources: sources.map(({ _id, visits }) => ({ source: _id, visits })),
    };
  },
});
