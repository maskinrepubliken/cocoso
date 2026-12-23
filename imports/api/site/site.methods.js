import { Meteor } from 'meteor/meteor';
import { check } from 'meteor/check';

import Site, { getSite, sitePublicFields } from './site';
import { isAdmin } from '../users/user.roles';
import Memberships from '../memberships/membership';
import dayjs from 'dayjs';

import {
  LISTED_AS_ORGANIZER,
  attachMembershipsToUsers,
} from '../memberships/membership.helpers';
import Activities from '../activities/activity';
import methodError from '../_utils/methodError';

// The name as the listing shows it: first and last name, else username.
const displayName = (user) =>
  [user.firstName, user.lastName].filter(Boolean).join(' ') ||
  user.username ||
  '';

// Organizers with something ahead first, then the rest; alphabetical
// within each group, so the listing is stable and the active ones lead.
function sortOrganizers(users) {
  if (!users || users.length === 0) {
    return [];
  }
  const collator = new Intl.Collator('sv', { sensitivity: 'base' });
  return [...users].sort((a, b) => {
    const aActive = (a.upcomingCount || 0) > 0 ? 0 : 1;
    const bActive = (b.upcomingCount || 0) > 0 ? 0 : 1;
    if (aActive !== bActive) {
      return aActive - bActive;
    }
    return collator.compare(displayName(a), displayName(b));
  });
}

const publicUserFields = {
  _id: 1,
  avatar: 1,
  bio: 1,
  contactInfo: 1,
  firstName: 1,
  isPublic: 1,
  keywords: 1,
  lastName: 1,
  username: 1,
};

// How many public events each organizer has ahead, as author or
// co-organizer: the sign of life on the people listing.
async function attachUpcomingCounts(users) {
  const today = dayjs().format('YYYY-MM-DD');
  const ids = users.map((user) => user._id);
  const upcoming = await Activities.find(
    {
      isPublicActivity: true,
      isArchived: { $ne: true },
      'datesAndTimes.endDate': { $gte: today },
      $or: [{ authorId: { $in: ids } }, { 'organizers.userId': { $in: ids } }],
    },
    { fields: { authorId: 1, 'organizers.userId': 1 } }
  ).fetchAsync();
  const counts = {};
  upcoming.forEach((activity) => {
    const people = new Set([
      activity.authorId,
      ...(activity.organizers || []).map((o) => o.userId),
    ]);
    people.forEach((id) => {
      counts[id] = (counts[id] || 0) + 1;
    });
  });
  return users.map((user) => ({
    ...user,
    upcomingCount: counts[user._id] || 0,
  }));
}

async function requireAdmin() {
  const user = await Meteor.userAsync();
  if (!user || !(await isAdmin(user._id))) {
    throw new Meteor.Error('not-allowed', 'You are not allowed');
  }
  return user;
}

Meteor.methods({
  async getSite() {
    return await getSite(sitePublicFields);
  },

  async getSiteMembersForAdmin() {
    await requireAdmin();

    const memberships = await Memberships.find({}).fetchAsync();
    const userIds = memberships.map((m) => m.userId);
    const users = await Meteor.users
      .find(
        { _id: { $in: userIds } },
        {
          fields: {
            username: 1,
            firstName: 1,
            lastName: 1,
            emails: 1,
            avatar: 1,
            isAlias: 1,
            invitedAt: 1,
            termsAcceptedAt: 1,
          },
        }
      )
      .fetchAsync();
    const userById = Object.fromEntries(users.map((u) => [u._id, u]));

    return memberships.map((m) => {
      const user = userById[m.userId];
      return {
        id: m.userId,
        username: user?.username,
        email: user?.emails?.[0]?.address,
        avatar: user?.avatar?.src,
        role: m.role,
        joinDate: m.joinDate,
        isPublic: m.isPublic,
        isOrganizer: Boolean(m.isOrganizer),
        // An organizer profile without a login (user.alias.js)
        isAlias: Boolean(user?.isAlias),
        // Shown on the organizers page, as LISTED_AS_ORGANIZER has it
        isListed: Boolean(m.isPublic && (m.isOrganizer || m.role === 'admin')),
        // As the profile page shows it; an alias has only a first name
        name: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
        // Made from an alias, and not yet logged in to
        isInvited: Boolean(user?.invitedAt && !user?.termsAcceptedAt),
      };
    });
  },

  // The public people listing shows only organizers, and the admins who
  // show their profile.
  async getSiteMembers() {
    const memberships = await Memberships.find(LISTED_AS_ORGANIZER, {
      fields: { userId: 1 },
    }).fetchAsync();
    const userIds = memberships.map((m) => m.userId);

    const users = await Meteor.users
      .find({ _id: { $in: userIds } }, { fields: publicUserFields })
      .fetchAsync();

    const usersWithMemberships = await attachMembershipsToUsers(users);
    const withCounts = await attachUpcomingCounts(usersWithMemberships);

    return sortOrganizers(withCounts);
  },

  async updateSiteSettings(newSettings) {
    check(newSettings, Object);
    await requireAdmin();
    const site = await getSite();

    try {
      await Site.updateAsync(site._id, {
        $set: {
          settings: { ...site.settings, ...newSettings },
        },
      });
    } catch (error) {
      throw methodError(error);
    }
  },

  async updateSiteTheme(theme) {
    check(theme, Object);
    await requireAdmin();
    const site = await getSite();

    try {
      await Site.updateAsync(site._id, { $set: { theme } });
    } catch (error) {
      throw methodError(error);
    }
  },

  async assignSiteLogo(image, imagePng) {
    check(image, String);
    await requireAdmin();
    const site = await getSite();

    try {
      await Site.updateAsync(site._id, {
        $set: {
          logo: image,
          ...(imagePng ? { logoPng: imagePng } : {}),
        },
      });
    } catch (error) {
      throw methodError(error);
    }
  },

  async getEmails() {
    await requireAdmin();
    const site = await getSite();
    return site?.emails;
  },

  async updateEmail(email, emailIndex) {
    check(emailIndex, Number);
    await requireAdmin();
    const site = await getSite();

    const newEmails = [...site.emails];
    newEmails[emailIndex] = email;

    try {
      await Site.updateAsync(site._id, { $set: { emails: newEmails } });
    } catch (error) {
      throw methodError(error);
    }
  },
});
