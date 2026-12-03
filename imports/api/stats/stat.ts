import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';

/**
 * Visitor statistics, counted by the site itself: how often a page was
 * opened on a day, by how many visitors, and what they pressed there.
 * Nothing here says who a visitor was.
 *
 * - `pageStats`: one document per day and page, plus one for the whole
 *   site (`path: '*'`). Only numbers; kept for good.
 * - `statVisitors`: tells a returning visitor from a new one within a day.
 *   The id is a hash of the day's salt, the IP address and the browser's
 *   name, so neither can be read back from it. Gone after two days.
 * - `statSalts`: the day's salt. Gone after two days, and with it any way
 *   of making the same hash again.
 */
export interface PageStatDoc {
  _id: string;
  // YYYY-MM-DD
  day: string;
  // The page's address without query; '*' is the whole site
  path: string;
  // The section's key ('activities', 'resources', 'home', …)
  section: string;
  // The event, when the page is an event's
  entryId?: string;
  views?: number;
  visitors?: number;
  // Presses on the page: sharing it, saving it to a calendar, following
  // a link away from the site
  share?: number;
  calendar?: number;
  link?: number;
}

export const PageStats = new Mongo.Collection<PageStatDoc>('pageStats');

export const StatVisitors = new Mongo.Collection<{
  _id: string;
  createdAt: Date;
}>('statVisitors');

export const StatSalts = new Mongo.Collection<{
  _id: string;
  value: string;
  createdAt: Date;
}>('statSalts');

const TWO_DAYS = 2 * 24 * 60 * 60;

if (Meteor.isServer) {
  Meteor.startup(async () => {
    await PageStats.rawCollection().createIndex({ day: 1 });
    await PageStats.rawCollection().createIndex({ entryId: 1, day: 1 });
    await StatVisitors.rawCollection().createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: TWO_DAYS }
    );
    await StatSalts.rawCollection().createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: TWO_DAYS }
    );
  });
}
