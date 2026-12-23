import { Mongo } from 'meteor/mongo';
import SimpleSchema from 'simpl-schema';
import { Schemas } from '../_utils/schemas';

const Activities = new Mongo.Collection('activities');

Activities.schema = new SimpleSchema({
  _id: Schemas.Id,

  authorId: Schemas.Id,
  authorName: { type: String },

  title: { type: String },
  subTitle: {
    type: String,
    optional: true,
  },
  longDescription: { type: String, optional: true },
  images: { type: Array, optional: true },
  // The first picture's shape (activity.imageShape.js)
  imageShape: { type: Object, optional: true },
  'imageShape.src': { type: String },
  'imageShape.ratio': { type: Number, optional: true },
  'images.$': { type: String },
  imagesLegacy: { type: Array, optional: true },
  'imagesLegacy.$': { type: String, optional: true },
  resource: { type: String, optional: true },
  resourceId: { type: String, regEx: SimpleSchema.RegEx.Id, optional: true },
  // Copied from the resource when one is set, otherwise chosen by the
  // author. Empty means the whole municipality.
  locationId: { type: String, optional: true },
  // The kinds of event, keys from imports/ui/pages/activities/eventKinds.ts;
  // an event can be several (read with kindsOf in _utils/kinds.ts)
  kinds: { type: Array, optional: true },
  'kinds.$': { type: String },
  // Before kinds: the one kind, as category.key. Moved to kinds by
  // scripts/migrations/2026-10-kinds.mongosh.js
  category: { type: Object, optional: true },
  'category.key': { type: String },
  // Shown only when no place is selected (the municipality pages).
  isMunicipalityOnly: { type: Boolean, optional: true },

  // Co-organizers next to the author: they can edit the event and see
  // the sign-ups, and their public contact details are shown on the page.
  organizers: { type: Array, optional: true },
  'organizers.$': new SimpleSchema({
    userId: Schemas.Id,
    username: { type: String },
  }),
  // Contact details for this event in particular, next to the organizers'.
  contact: { type: new SimpleSchema(Schemas.PublicContact), optional: true },
  // Without contact details of its own: the one organizer whose profile
  // details the page shows. Empty shows every organizer's.
  contactUserId: { type: String, optional: true },

  // Only for an event that is not held at a place (resourceId): a place
  // brings its own address. See activity.place.js.
  address: { type: new SimpleSchema(Schemas.Address), optional: true },
  capacity: { type: SimpleSchema.Integer, defaultValue: 40 },
  place: { type: String, optional: true },

  datesAndTimes: { type: Array },
  'datesAndTimes.$': new SimpleSchema({
    startDate: { type: String },
    startTime: { type: String },
    endDate: { type: String },
    endTime: { type: String },
    attendees: { type: Array, defaultValue: [] },
    'attendees.$': {
      type: new SimpleSchema({
        email: Schemas.Email,
        username: { type: String, optional: true },
        firstName: { type: String, optional: true },
        lastName: { type: String, optional: true },
        numberOfPeople: { type: SimpleSchema.Integer, optional: true },
        // Hides the name from everyone but the organizer and admins.
        isNameHidden: { type: Boolean, optional: true },
        registerDate: { type: Date },
      }),
      optional: true,
    },
  }),

  // practicalInfo: { type: String, optional: true }, // null
  // internalInfo: { type: String, optional: true }, // null

  isSentForReview: { type: Boolean },
  isPublicActivity: { type: Boolean, optional: true },
  isRegistrationDisabled: { type: Boolean, optional: true },
  isRegistrationEnabled: { type: Boolean, optional: true, defaultValue: true },
  isPublished: { type: Boolean },
  // Archived events leave every public listing and can only then be deleted.
  isArchived: { type: Boolean, optional: true },
  archivedAt: { type: Date, optional: true },
  // Cancelled events stay listed, marked, until their date has passed;
  // sign-up and following close. See activity.cancel.ts.
  cancelledAt: { type: Date, optional: true },
  // The organizer's words on why, shown on the page and in the mail
  cancelMessage: { type: String, optional: true },

  // Copied from another calendar by a mirror (imports/api/mirrors): which
  // one, and which event there. The mirror rewrites the title, text, time,
  // picture and kinds on every run until the event is detached.
  mirror: { type: Object, optional: true },
  'mirror.mirrorId': { type: String },
  'mirror.kind': { type: String, optional: true },
  'mirror.externalId': { type: String },
  // Every event at the source this one's occasions still to come are,
  // when it is several there (the first is externalId)
  'mirror.externalIds': { type: Array, optional: true },
  'mirror.externalIds.$': { type: String },
  // The event's own page at the source
  'mirror.sourceUrl': { type: String, optional: true },
  'mirror.sourceModifiedAt': { type: Date, optional: true },
  // The source's picture the stored one was made from
  'mirror.imageSource': { type: String, optional: true },
  'mirror.syncedAt': { type: Date, optional: true },
  // Whether people sign up (or buy a ticket) for it at the source; without
  // it the event's page offers no sign-up there
  'mirror.hasSignUp': { type: Boolean, optional: true },
  // Left alone by the mirror from now on, with its own edits kept
  'mirror.isDetached': { type: Boolean, optional: true },

  groupId: { type: String, regEx: SimpleSchema.RegEx.Id, optional: true },
  isGroupMeeting: { type: Boolean, optional: true },
  // A group meeting's own name ("Höstmöte"); its title is the group's
  // name followed by it, so lists and the calendar show both
  meetingTitle: { type: String, optional: true },
  isGroupPrivate: { type: Boolean, optional: true },

  latestUpdate: { type: Date, optional: true },
  creationDate: { type: Date },
});

Activities.attachSchema(Activities.schema);

export default Activities;
