import { Meteor } from 'meteor/meteor';
import { DDPRateLimiter } from 'meteor/ddp-rate-limiter';

/**
 * Per-connection rate limits for methods that send email, create accounts,
 * write files, or can be used to enumerate users. Limits are generous for a
 * human and tight for a script. Adjust here rather than in the methods.
 */
const RULES = [
  // Anything that results in an outbound email.
  {
    methods: [
      'resetUserPassword',
      'forgotPassword',
      'requestLoginCode',
      'registerAttendance',
      'updateAttendance',
      'removeAttendance',
      'findAttendance',
      'sendNewsletter',
      'sendActivityMessage',
      'sendTestPush',
      'sendFeedback',
    ],
    limit: 5,
    intervalMs: 60 * 1000,
  },
  // Notification settings, following events and unsubscribe links.
  {
    methods: [
      'savePushSubscription',
      'removePushSubscription',
      'setNotificationPrefs',
      'followActivity',
      'unfollowActivity',
      'describeUnsubscribe',
      'unsubscribe',
    ],
    limit: 30,
    intervalMs: 60 * 1000,
  },
  // Account creation and username/email probing.
  {
    methods: ['isUsernameUnique', 'isEmailUnique'],
    limit: 10,
    intervalMs: 60 * 1000,
  },
  // Uploads write to local disk.
  {
    methods: ['images.upload', 'createDocument'],
    limit: 30,
    intervalMs: 60 * 1000,
  },
  // The header search fires as people type (debounced in the browser).
  {
    methods: ['searchSite'],
    limit: 120,
    intervalMs: 60 * 1000,
  },
  // Visitor statistics: one call per page opened or link pressed.
  {
    methods: ['trackPage'],
    limit: 60,
    intervalMs: 60 * 1000,
  },
  // Login attempts (Meteor's built-in `login` method).
  {
    methods: ['login'],
    limit: 10,
    intervalMs: 60 * 1000,
  },
];

Meteor.startup(() => {
  for (const rule of RULES) {
    const names = new Set(rule.methods);
    DDPRateLimiter.addRule(
      {
        type: 'method',
        name: (name) => names.has(name),
        connectionId: () => true,
      },
      rule.limit,
      rule.intervalMs
    );
  }
});
