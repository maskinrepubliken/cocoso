import { Meteor } from 'meteor/meteor';
import DOMPurify from 'isomorphic-dompurify';

import Activities from '../activities/activity';
import Resources from '../resources/resource';
import { setActivityCancelled } from '../activities/activity.cancel';
import { cleanKinds } from '../_utils/kinds';
import { EVENT_KIND_KEYS } from '../../ui/pages/activities/eventKinds';
import { processImage } from '../_utils/services/imageProcessor';
import {
  deleteMultipleMedia,
  sanitizeSegment,
  saveMedia,
} from '../_utils/services/mediaStorage';
import { warmShareImage } from '../share/shareImage.server';
import escapeHtml from '../_utils/escapeHtml';
import Mirrors, {
  MirrorRuns,
  type MirrorDoc,
  type MirrorRunProblem,
} from './mirror';
import { fetchAxiellEvents, type SourceEvent } from './axiell';
import { fetchBioSeEvents } from './bioSe';

/**
 * Running a mirror: the source's events still to come at its place, made
 * into events in Cocoso and kept like the source.
 *
 * - New at the source: added, public and published, with sign-up closed
 *   (people sign up or buy their ticket at the source; the text links
 *   there, and the page offers it when the source has sign-up for the
 *   event, mirror.hasSignUp). The source's events with the same title and text, for a
 *   library also nearly the same text (a
 *   library's weekly "Tekniksupport", a film's screenings) are one event
 *   here with an occasion for each (groupEvents); occasions already held
 *   stay on it when the source stops listing them.
 * - Changed: title, text, time, picture and kinds rewritten. Those
 *   following are not told; the source is where the event is kept.
 * - Cancelled at the source: marked cancelled (setActivityCancelled), which
 *   does tell those following, and unmarked if the source takes it back.
 * - Gone from the source while still to come: deleted. (A cinema's
 *   screening may leave bio.se as it begins, so one that has begun is
 *   kept.)
 * - Detached by its organizer (mirror.isDetached): left alone.
 *
 * Runs every hour for each enabled mirror, and from Admin →
 * Speglingar ("Synka nu"). Every run is written into the logbook
 * (MirrorRuns) that admins read on the control panel. Server only.
 */

const ZONE = 'Europe/Stockholm';
const INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_MS = 60 * 1000;
// How long the logbook's entries are kept
const LOG_KEPT_MS = 90 * 24 * 60 * 60 * 1000;

// The source's tags (Knallebiblioteken's) to Cocoso's kinds
// (imports/ui/pages/activities/eventKinds.ts)
const TAG_KINDS: Record<string, string> = {
  sagostund: 'barn',
  ramsor: 'barn',
  sång: 'barn',
  pyssel: 'barn',
  läslov: 'barn',
  knallenallen: 'barn',
  litteratur: 'kultur',
  boktips: 'kultur',
  bokcirkel: 'kultur',
  bokklubb: 'kultur',
  läsecirkel: 'kultur',
  högläsning: 'kultur',
  författarbesök: 'kultur',
  knalleläser: 'kultur',
  musik: 'kultur',
  teater: 'kultur',
  dans: 'kultur',
  skriva: 'kultur',
  skapa: 'kultur',
  film: 'bio',
  teknik: 'larande',
  'it-support': 'larande',
  digitalt: 'larande',
  föreläsning: 'larande',
  workshop: 'larande',
  rådgivning: 'larande',
  släktforskning: 'larande',
  språkcafé: 'larande',
  emedborgarveckan: 'larande',
  demokrati: 'larande',
  fika: 'social',
  stickcafé: 'social',
  boktipscafé: 'social',
  spel: 'social',
  fröbibliotek: 'natur',
};

export function kindsForTags(tags: string[], fallback: string[] = []) {
  const kinds = tags
    .map((tag) => TAG_KINDS[tag.trim().toLowerCase()])
    .filter(Boolean);
  const cleaned = cleanKinds(kinds, EVENT_KIND_KEYS);
  return cleaned.length > 0 ? cleaned : cleanKinds(fallback, EVENT_KIND_KEYS);
}

// "2026-11-16T14:00:00Z" → { date: '2026-11-16', time: '15:00' } in Sweden
const localParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function localDateTime(when: Date) {
  const part = (type: string) =>
    localParts.formatToParts(when).find((p) => p.type === type)?.value || '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

// The source's text as Cocoso stores it: its paragraphs, lists and links,
// without the inline fonts and sizes of the editor it was written in, and
// a last line linking to the event at the source, which says to sign up
// there only when the source has sign-up for it. A cinema's screening
// also links to the cinema's own site, when the mirror has it.
export function describe(event: SourceEvent, mirror: MirrorDoc) {
  const isCinema = mirror.kind === 'bio-se';
  const link = `<p><a href="${escapeHtml(sourceUrl(event, mirror))}">${
    isCinema
      ? 'Läs mer och köp biljett hos'
      : event.hasSignUp
      ? 'Läs mer och anmäl dig hos'
      : 'Läs mer hos'
  } ${escapeHtml(mirror.sourceName)} →</a></p>`;
  const cinemaLink =
    isCinema && mirror.cinemaUrl
      ? `<p><a href="${escapeHtml(mirror.cinemaUrl)}">${escapeHtml(
          mirror.sourceLocation
        )} – biografens egen sida →</a></p>`
      : '';
  return DOMPurify.sanitize(
    `${event.description || ''}\n${link}\n${cinemaLink}`,
    {
      ALLOWED_TAGS: [
        'p',
        'br',
        'strong',
        'b',
        'em',
        'i',
        'u',
        'a',
        'ul',
        'ol',
        'li',
        'h2',
        'h3',
        'h4',
        'blockquote',
      ],
      ALLOWED_ATTR: ['href'],
    }
  )
    .replace(/<p>(\s|&nbsp;|\u00a0)*<\/p>/g, '')
    .trim();
}

export const sourceUrl = (event: SourceEvent, mirror: MirrorDoc) =>
  event.url ||
  (mirror.eventUrl || '').replace('{id}', encodeURIComponent(event.id));

// The source's events still to come, read as the mirror's kind is read
function fetchEvents(mirror: MirrorDoc): Promise<SourceEvent[]> {
  switch (mirror.kind) {
    case 'bio-se':
      return fetchBioSeEvents(mirror);
    case 'axiell-events':
    default:
      return fetchAxiellEvents(mirror.customerId || '', mirror.sourceLocation);
  }
}

function datesOf(event: SourceEvent) {
  const start = localDateTime(event.start);
  const end = localDateTime(event.end < event.start ? event.start : event.end);
  return {
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
  };
}

const dateKey = (d: {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}) => `${d.startDate} ${d.startTime} ${d.endDate} ${d.endTime}`;

// The source's events an event here was made of: one, or every occasion
// still to come at its last run
const externalIdsOf = (activity: any): string[] =>
  activity?.mirror?.externalIds?.length
    ? activity.mirror.externalIds
    : [activity?.mirror?.externalId].filter(Boolean);

// The words of a text, without its tags
const wordsOf = (html: string) =>
  new Set(
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
  );

// How alike two texts are: the share of their words that both have
// (1 for the same words, 0 for none in common)
export function likeness(a: string, b: string) {
  const [wordsA, wordsB] = [wordsOf(a), wordsOf(b)];
  const shared = [...wordsA].filter((word) => wordsB.has(word)).length;
  const all = wordsA.size + wordsB.size - shared;
  return all === 0 ? 1 : shared / all;
}

// From how alike two of a library's texts count as the same event's. A
// course whose text lists the dates left ("19 januari" gone from the
// later one) is far above it; two weeks of "After School" with a game
// each are far below.
const SAME_TEXT = 0.8;

// The source's events as the events they become here, each with its
// occasions in order. A library lists every time of "Tekniksupport" or
// "Högläsning" as an event of its own; those with the same title and the
// same text, or nearly (SAME_TEXT), are one event here, with an occasion
// for each and the next occasion's text. So are a film's screenings at a
// cinema, but only with the very same text: it holds how the film is
// shown (language, subtitles, screen), and a dubbed and a subtitled
// showing are two events. A cancelled time stands alone, since it is the
// event that is cancelled here, not one of its occasions.
export function groupEvents(
  events: SourceEvent[],
  kind: MirrorDoc['kind']
): SourceEvent[][] {
  const isSameText = (a: string, b: string) =>
    a.trim() === b.trim() || (kind !== 'bio-se' && likeness(a, b) >= SAME_TEXT);
  const groups: SourceEvent[][] = [];
  [...events]
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .forEach((event) => {
      const title = event.title.trim().toLowerCase();
      const group =
        !event.isCancelled &&
        groups.find(
          ([first]) =>
            !first.isCancelled &&
            first.title.trim().toLowerCase() === title &&
            isSameText(first.description, event.description)
        );
      if (group) {
        group.push(event);
      } else {
        groups.push([event]);
      }
    });
  return groups;
}

// Which event here each group goes on as: the one already holding most of
// its occasions, each event here for one group at most. Events that have
// become occasions of another are left unclaimed.
export function claimActivities(
  groups: SourceEvent[][],
  owners: Map<string, any>
): Map<SourceEvent[], any> {
  const shares: { group: SourceEvent[]; activity: any; count: number }[] = [];
  groups.forEach((group) => {
    const counts = new Map<any, number>();
    group.forEach((event) => {
      const owner = owners.get(event.id);
      if (owner) {
        counts.set(owner, (counts.get(owner) || 0) + 1);
      }
    });
    counts.forEach((count, activity) =>
      shares.push({ group, activity, count })
    );
  });
  const claimed = new Map<SourceEvent[], any>();
  const taken = new Set<any>();
  shares
    .sort((a, b) => b.count - a.count)
    .forEach(({ group, activity }) => {
      if (!claimed.has(group) && !taken.has(activity)) {
        claimed.set(group, activity);
        taken.add(activity);
      }
    });
  return claimed;
}

// The source's picture, made into Cocoso's sizes and stored with the
// event's own pictures; returns the full size's address
async function storePicture(
  mirror: MirrorDoc,
  event: SourceEvent
): Promise<string | null> {
  if (!event.imageUrl) {
    return null;
  }
  const response = await fetch(event.imageUrl, {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new Error(`picture: ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const { variants } = await processImage(buffer, 'entry');
  // A new folder for each new picture, so browsers don't keep the old one
  const folder = `images/mirror-${sanitizeSegment(
    mirror._id
  )}/${sanitizeSegment(event.id)}-${Date.now().toString(36)}`;
  const urls = await Promise.all(
    variants.map((variant) =>
      saveMedia(variant.buffer, `${folder}/${variant.suffix}.webp`)
    )
  );
  const full = variants.findIndex((variant) => variant.suffix === 'full');
  return urls[full >= 0 ? full : urls.length - 1];
}

// Every size of a picture stored by storePicture
const picturesOf = (url?: string) =>
  url && url.includes('/images/mirror-')
    ? ['thumb', 'small', 'medium', 'full'].map((size) =>
        url.replace(/\/full\.webp$/, `/${size}.webp`)
      )
    : [];

// Whether the event's last date is still to come, in Swedish time: not
// yet over, or with notBegun not yet begun
function isStillToCome(
  activity: any,
  now: { date: string; time: string },
  notBegun = false
) {
  const dates = activity.datesAndTimes || [];
  const last = dates[dates.length - 1];
  if (!last) {
    return false;
  }
  const edge = notBegun
    ? `${last.startDate} ${last.startTime}`
    : `${last.endDate} ${last.endTime}`;
  return edge > `${now.date} ${now.time}`;
}

export interface MirrorRunResult {
  created: number;
  updated: number;
  removed: number;
  // What a dry run would do, per event
  preview?: {
    action: 'create' | 'update' | 'keep' | 'detached';
    title: string;
    startDate: string;
    startTime: string;
    endTime: string;
    // How many occasions still to come, the first of them given above
    occasions: number;
    kinds: string[];
    isCancelled: boolean;
  }[];
}

export async function syncMirror(
  mirror: MirrorDoc,
  { dryRun = false }: { dryRun?: boolean } = {}
): Promise<MirrorRunResult> {
  const resource = await Resources.findOneAsync(mirror.resourceId, {
    fields: { label: 1, locationId: 1, images: 1 },
  });
  if (!resource) {
    throw new Meteor.Error('not-found', 'The place in Cocoso is gone', 'place');
  }
  const organizer = await Meteor.users.findOneAsync(mirror.organizerId, {
    fields: { username: 1 },
  });
  if (!organizer) {
    throw new Meteor.Error(
      'not-found',
      'The organizer account is gone',
      'organizer'
    );
  }

  const events = await fetchEvents(mirror);
  const existing = await Activities.find({
    'mirror.mirrorId': mirror._id,
  }).fetchAsync();
  // Which event here each of the source's events is part of
  const owners = new Map<string, any>();
  existing.forEach((activity: any) =>
    externalIdsOf(activity).forEach((id) => owners.set(id, activity))
  );

  const result: MirrorRunResult = {
    created: 0,
    updated: 0,
    removed: 0,
    ...(dryRun ? { preview: [] } : {}),
  };
  const now = localDateTime(new Date());
  const nowEdge = `${now.date} ${now.time}`;

  // What its organizer has detached is left alone, with the source's
  // events it was made of
  const detached = new Set<any>();
  const groups = groupEvents(
    events.filter((event) => {
      const owner = owners.get(event.id);
      if (owner?.mirror?.isDetached) {
        detached.add(owner);
        return false;
      }
      return true;
    }),
    mirror.kind
  );
  detached.forEach((activity: any) => {
    const first = activity.datesAndTimes?.[0];
    result.preview?.push({
      action: 'detached',
      title: activity.title,
      startDate: first?.startDate || '',
      startTime: first?.startTime || '',
      endTime: first?.endTime || '',
      occasions: activity.datesAndTimes?.length || 1,
      kinds: activity.kinds || [],
      isCancelled: Boolean(activity.cancelledAt),
    });
  });
  const claimed = claimActivities(groups, owners);
  let failed = 0;

  for (const group of groups) {
    // The next occasion speaks for the event: its page at the source is
    // the one linked, and its picture and tags are the event's
    const event = group[0];
    const before: any = claimed.get(group);
    const sourceDates = group.map(datesOf);
    const sourceKeys = new Set(sourceDates.map(dateKey));
    const attendeesBefore = new Map<string, any[]>(
      (before?.datesAndTimes || []).map((d: any) => [
        dateKey(d),
        d.attendees || [],
      ])
    );
    // The source lists only what is still to come; the occasions already
    // held stay on the event (bio.se may drop a screening as it begins)
    const held = (before?.datesAndTimes || []).filter(
      (d: any) =>
        !sourceKeys.has(dateKey(d)) &&
        (mirror.kind === 'bio-se'
          ? `${d.startDate} ${d.startTime}`
          : `${d.endDate} ${d.endTime}`) <= nowEdge
    );
    const datesAndTimes = [
      ...held,
      // Sign-ups made here before stay with their date
      ...sourceDates.map((d) => ({
        ...d,
        attendees: attendeesBefore.get(dateKey(d)) || [],
      })),
    ].sort((a, b) => dateKey(a).localeCompare(dateKey(b)));
    const dates = sourceDates[0];
    const hasSignUp = group.some((e) => e.hasSignUp);
    const externalIds = group.map((e) => e.id);
    const kinds = kindsForTags(event.tags, mirror.defaultKinds);
    const longDescription = describe(event, mirror);

    const changed =
      !before ||
      before.resourceId !== resource._id ||
      before.authorId !== organizer._id ||
      before.title !== event.title ||
      before.longDescription !== longDescription ||
      JSON.stringify((before.datesAndTimes || []).map(dateKey)) !==
        JSON.stringify(datesAndTimes.map(dateKey)) ||
      JSON.stringify(externalIdsOf(before)) !== JSON.stringify(externalIds) ||
      JSON.stringify(before.kinds || []) !== JSON.stringify(kinds) ||
      before.mirror?.hasSignUp !== hasSignUp ||
      (before.mirror?.imageSource || '') !== (event.imageUrl || '');
    const cancelChanged =
      Boolean(before) && event.isCancelled !== Boolean(before.cancelledAt);

    if (dryRun) {
      result.preview?.push({
        action: !before
          ? 'create'
          : changed || cancelChanged
          ? 'update'
          : 'keep',
        title: event.title,
        ...dates,
        occasions: group.length,
        kinds,
        isCancelled: event.isCancelled,
      });
      if (!before) {
        result.created += 1;
      } else if (changed || cancelChanged) {
        result.updated += 1;
      }
      continue;
    }

    try {
      // The picture: the source's, made anew only when it changed;
      // without one, the place's
      let images: string[] | undefined = before?.images;
      let oldPictures: string[] = [];
      if ((before?.mirror?.imageSource || '') !== (event.imageUrl || '')) {
        const stored = await storePicture(mirror, event);
        oldPictures = picturesOf(before?.images?.[0]);
        images = stored ? [stored] : undefined;
      }
      if (!images?.length) {
        images = resource.images?.length ? [resource.images[0]] : [];
      }

      const mirrorFields = {
        mirrorId: mirror._id,
        kind: mirror.kind,
        externalId: event.id,
        externalIds,
        hasSignUp,
        sourceUrl: sourceUrl(event, mirror),
        ...(event.modifiedAt ? { sourceModifiedAt: event.modifiedAt } : {}),
        ...(event.imageUrl ? { imageSource: event.imageUrl } : {}),
        syncedAt: new Date(),
      };

      if (!before) {
        const activityId = await Activities.insertAsync({
          authorId: organizer._id,
          authorName: organizer.username,
          title: event.title,
          longDescription,
          images,
          kinds,
          resourceId: resource._id,
          resource: resource.label,
          ...(resource.locationId ? { locationId: resource.locationId } : {}),
          isMunicipalityOnly: false,
          datesAndTimes,
          isPublicActivity: true,
          isPublished: true,
          isSentForReview: false,
          // People sign up at the source; the text links there
          isRegistrationEnabled: false,
          ...(event.isCancelled ? { cancelledAt: new Date() } : {}),
          mirror: mirrorFields,
          creationDate: new Date(),
        } as any);
        warmShareImage('activity', activityId);
        result.created += 1;
        continue;
      }

      if (changed) {
        await Activities.updateAsync(
          { _id: before._id },
          {
            $set: {
              // The mirror's place and organizer, should they have changed
              authorId: organizer._id,
              authorName: organizer.username,
              resourceId: resource._id,
              resource: resource.label,
              ...(resource.locationId
                ? { locationId: resource.locationId }
                : {}),
              title: event.title,
              longDescription,
              images,
              kinds,
              datesAndTimes,
              mirror: mirrorFields,
              latestUpdate: new Date(),
            },
          }
        );
        await deleteMultipleMedia(oldPictures).catch(() => null);
        warmShareImage('activity', before._id);
      }
      if (cancelChanged) {
        await setActivityCancelled(before, { cancelled: event.isCancelled });
      }
      if (changed || cancelChanged) {
        result.updated += 1;
      }
    } catch (error) {
      // One event that fails doesn't stop the others
      failed += 1;
      console.error(
        `[mirror] ${mirror.name}: ${event.id} failed`,
        (error as Error)?.message
      );
    }
  }

  // Not among the source's events any more while still to come: deleted,
  // whether gone from the source or now an occasion of another event here.
  // An empty answer with events still to come here is more likely a fault
  // at the source, so nothing is deleted on it.
  const kept = new Set<any>(claimed.values());
  const gone = existing.filter(
    (activity: any) =>
      !kept.has(activity) &&
      !activity.mirror.isDetached &&
      isStillToCome(activity, now, mirror.kind === 'bio-se')
  );
  if (events.length === 0 && gone.length > 0) {
    throw new Meteor.Error(
      'empty-source',
      'The source listed no events; none were removed'
    );
  }
  // Nor on a run where an event could not be written: what would be
  // deleted may be occasions the failed one was to take over
  if (failed > 0) {
    return result;
  }
  result.removed = gone.length;
  if (!dryRun) {
    for (const activity of gone as any[]) {
      await Activities.removeAsync({ _id: activity._id });
      await deleteMultipleMedia(picturesOf(activity.images?.[0])).catch(
        () => null
      );
    }
  }
  return result;
}

// One run of a mirror, with its outcome kept on it for the admin page
// Why a run failed, as the logbook tells it
function problemOf(error: any): MirrorRunProblem {
  if (error?.error === 'empty-source') {
    return 'empty-source';
  }
  if (error?.error === 'not-found') {
    return error.details === 'organizer' ? 'organizer-gone' : 'place-gone';
  }
  return 'source';
}

// A run written into the logbook: added to the mirror's latest entry when
// it went the same way (nothing new, or the same failure), otherwise an
// entry of its own
async function logRun(
  mirror: MirrorDoc,
  result: Pick<MirrorRunResult, 'created' | 'updated' | 'removed'>,
  problem?: MirrorRunProblem
) {
  const at = new Date();
  const outcome = problem
    ? 'failed'
    : result.created + result.updated + result.removed > 0
    ? 'changed'
    : 'unchanged';
  const latest = await MirrorRuns.findOneAsync(
    { mirrorId: mirror._id },
    { sort: { at: -1 } }
  );
  if (
    latest &&
    outcome !== 'changed' &&
    latest.outcome === outcome &&
    latest.problem === problem
  ) {
    await MirrorRuns.updateAsync(
      { _id: latest._id },
      { $set: { at, mirrorName: mirror.name }, $inc: { times: 1 } }
    );
    return;
  }
  await MirrorRuns.insertAsync({
    mirrorId: mirror._id,
    mirrorName: mirror.name,
    outcome,
    created: result.created,
    updated: result.updated,
    removed: result.removed,
    ...(problem ? { problem } : {}),
    firstAt: at,
    at,
    times: 1,
  } as any);
  await MirrorRuns.removeAsync({
    at: { $lt: new Date(at.getTime() - LOG_KEPT_MS) },
  });
}

export async function runMirror(mirror: MirrorDoc): Promise<MirrorRunResult> {
  // The logbook is for reading; a run doesn't fail on it
  const log = (...args: Parameters<typeof logRun>) =>
    logRun(...args).catch((error) =>
      console.error('[mirror] logbook:', error?.message)
    );
  try {
    const result = await syncMirror(mirror);
    await log(mirror, result);
    await Mirrors.updateAsync(
      { _id: mirror._id },
      { $set: { lastRun: { at: new Date(), ...result } } }
    );
    console.info(
      `[mirror] ${mirror.name}: ${result.created} new, ${result.updated} changed, ${result.removed} removed`
    );
    return result;
  } catch (error: any) {
    const reason = error?.reason || error?.message || String(error);
    await Mirrors.updateAsync(
      { _id: mirror._id },
      {
        $set: {
          lastRun: {
            at: new Date(),
            created: 0,
            updated: 0,
            removed: 0,
            error: reason,
          },
        },
      }
    );
    await log(mirror, { created: 0, updated: 0, removed: 0 }, problemOf(error));
    console.error(`[mirror] ${mirror.name} failed:`, reason);
    throw error;
  }
}

// One run at a time, so a slow source can't have two runs write the same
// events
let running = false;

export async function runEnabledMirrors() {
  if (running) {
    return;
  }
  running = true;
  try {
    const mirrors = await Mirrors.find({ isEnabled: true }).fetchAsync();
    for (const mirror of mirrors) {
      await runMirror(mirror).catch(() => null);
    }
  } finally {
    running = false;
  }
}

export async function runMirrorAlone(mirror: MirrorDoc) {
  if (running) {
    throw new Meteor.Error('busy', 'A mirror is running, try again shortly');
  }
  running = true;
  try {
    return await runMirror(mirror);
  } finally {
    running = false;
  }
}

if (Meteor.isServer) {
  Meteor.startup(() => {
    const tick = () =>
      runEnabledMirrors().catch((error) =>
        console.error('[mirror] runs failed', error)
      );
    Meteor.setTimeout(tick, FIRST_RUN_MS);
    Meteor.setInterval(tick, INTERVAL_MS);
  });
}
