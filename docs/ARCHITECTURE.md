# Architecture

Cocoso is a single Meteor 3 application serving one site, here Tranemo
kommun, from one process and one MongoDB database. The municipality is
split into locations (villages and places) that each get their own pages
under the same brand and the same accounts. The client is React 18 with
React Router 7, server-side rendered on first load and hydrated in the
browser.

```
browser ──HTTP/DDP──▶ Meteor (Node 22)
                       ├─ SSR: React Router static handler → HTML
                       ├─ Meteor methods (all reads and writes)
                       ├─ 6 publications (current user, chats, DMs)
                       ├─ /media/*  local file serving
                       └─ MongoDB (one database)
```

## Source layout

| Path                                                               | Purpose                                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `client/main.js`, `client/main.html`, `client/main.css`            | Client entry, HTML shell, global stylesheet.                                                                                                     |
| `server/main.js`                                                   | Server entry; imports `imports/startup/server`.                                                                                                  |
| `imports/startup/client/index.jsx`                                 | Boot sequence: waits for i18n, loads the site and the locations, builds the router, hydrates.                                                    |
| `imports/startup/server/`                                          | `index.js` (SMTP, SSR hook), `api.js` (imports every API module), `serverRenderer.js`, `media.ts`, `rateLimits.js`.                              |
| `imports/startup/i18n.js`                                          | Shared i18next setup for client and server.                                                                                                      |
| `imports/appRoutes.js`, `imports/loaders.js`, `imports/actions.js` | Route table, route loaders, router actions.                                                                                                      |
| `imports/state.ts`                                                 | Global jotai atoms (site, locations, user, role, viewport).                                                                                      |
| `imports/api/<module>/`                                            | One folder per domain model: collection + schema, methods, occasionally mail templates and helpers.                                              |
| `imports/api/_utils/`                                              | Shared utilities: schemas, `publicUrl()`, `locationSelector()`, mail sending, image processing, media storage, i18n helpers.                     |
| `imports/ui/core/`                                                 | Design-system primitives built on Stitches (Box, Button, Modal, Tabs, …). Import from the barrel `/imports/ui/core`.                             |
| `imports/ui/layout/`                                               | App shell: header, menus, footer, wrapper, helmet.                                                                                               |
| `imports/ui/listing/` and `imports/ui/entry/`                      | Index pages and detail pages for each content type. Components suffixed `Hybrid` render identically on server and client.                        |
| `imports/ui/forms/`                                                | Schema-driven form engine and uploaders.                                                                                                         |
| `imports/ui/pages/help/`, `public/i18n/<lang>/help.yml`           | The help section: Om tjänsten, terms and privacy policy, accessibility statement (`/about`) and the guidebook (`/guide`). The text is the `help` translation namespace, loaded only on those pages; update it when what the site stores or how it works changes. |
| `imports/ui/pages/`                                                | Route components grouped by feature, including `admin/` and `locations/`.                                                                        |
| `public/i18n/<lang>/<ns>.yml`                                      | Translations (en, sv, tr), nine namespaces.                                                                                                      |

## The site and its locations

There is exactly one document in the `site` collection
(`imports/api/site`). It holds the site's name, contact details, logo, menu,
theme and email templates and is edited in the admin area. `getSite()`
reads it on the server; the UI reads it from `siteAtom` and receives the
server-rendered copy as the `siteDoc` route prop. There is no per-request tenant resolution and no
`host` field on documents any more; `ROOT_URL` is the one public address,
and `publicUrl(path)` builds absolute links from it for emails and
canonical tags.

The municipality is divided into **locations** (`imports/api/locations`):
villages and places with a slug, name, description, image, publish flag
and order, managed by admins under `/admin/locations`. Slugs are checked
against the site's own top-level routes (`reservedSlugs.js`). Published
locations are loaded once at boot into `locationsAtom`.

Resources, activities, groups and works carry an optional `locationId`.
A resource's location is chosen in its form. An activity held at a resource
takes the resource's location on the server (`resolveActivityLocation`)
and follows it if the resource moves; an activity without a resource picks
its own. Groups and works choose freely. No location means the whole
municipality. Listing methods take an optional location id and return the
place's own items plus municipality-wide ones (`locationSelector()`); the
loaders sort the place's own items first.

### URLs

The addresses are Swedish (`/evenemang`, `/platser`, `/arrangorer`,
`/logga-in`, …) while the code names each section by its English key
(`activities`, `resources`, `people`, `login`: also the menu item's name
and the feature flag). `imports/api/_utils/paths.ts` holds the mapping:
routes in `imports/appRoutes.js` are declared with `segment(key)` and every
link is built with `sitePath(key, …)`, so a section's address is changed in
that one file. `/admin` and the server's own paths (`/media`,
`/share-image`, `/unsubscribe-now`) are not translated.

Every page has one address. A listing narrowed to places is the same
listing with `?ort=<slug>[,<slug>]`; nothing about the chosen place is
stored in a cookie. `useCurrentLocation()`
(`imports/ui/utils/useLocation.ts`) gives the single place a page is about:
a place's own page, or a listing with exactly one `?ort=`.

`/@name` is a profile (`/:slug`, rendered by `SlugHandler`), with its
sections as leaf routes below it (`/@name/evenemang`); any other first
segment that is not a route renders the 404 page. The profile route is
declared after the routes with a fixed first segment, because of two routes
that fit an address equally well the first one wins.

`/orter/<slug>` is the location's landing page (`LocationLanding`): hero image,
description, an optional composable page attached by the admin, and
automatic sections for upcoming activities, venues and groups. The home
page shows a grid of the places above the first listing.

User accounts are global. A person has one account and at most one
`memberships` document with a role of `participant`, `contributor` or
`admin`; role checks live in `imports/api/users/user.roles.js` and take a
user id only. Location-scoped roles are not implemented yet.

## Addresses and contact details

Two shapes are shared across the data model, each with one module that
cleans and validates it on the server and one pair of UI components:

| Shape   | Fields                                                  | Module                         | Form / view                                         |
| ------- | ------------------------------------------------------- | ------------------------------ | --------------------------------------------------- |
| Address | `street`, `postalCode`, `city`, `coordinates {lat,lng}` | `imports/api/_utils/address.ts` | `forms/AddressFields`, `generic/ContactDetails` (`AddressDetails`) |
| Contact | `name`, `email`, `phone`, `website`                     | `imports/api/_utils/contact.ts` | `forms/ContactFields`, `generic/ContactDetails`     |

An address is complete with a town and either a street or coordinates (a
beach has no street address). Contact details count when they hold an
email or a phone.

| Document               | Address                                   | Contact                                            |
| ---------------------- | ----------------------------------------- | -------------------------------------------------- |
| Resource (place)       | **always** (`address`)                    | optional (`contact`)                               |
| Activity (event)       | from its place; its own only without one  | optional (`contact`), next to the organizers'      |
| Group (förening)       | –                                         | **always** (`contact`)                             |
| User                   | –                                         | optional (`publicContact`)                         |
| Organizer              | –                                         | **always** (`publicContact`)                       |

A place is a bookmark for an address: an activity held at a resource has
no address of its own, and `activity.place.js` looks the resource's
address up whenever the event is read (`placeAddress`), so correcting a
place's address corrects every event held there. An organizer is a
contributor or anyone named as author or co-organizer of an event
(`isOrganizer` in `activity.organizers.js`); creating an event, being
named co-organizer and saving an organizer's profile all require contact
details.

Maps are MapLibre GL JS with OpenFreeMap's OpenStreetMap tiles
(`generic/PlaceMap`). MapLibre is loaded from jsDelivr, pinned by version
and integrity hash, the first time a map is shown
(`ui/utils/loadMaplibre.ts`). A place saved with a street but no
coordinates is looked up in Nominatim on the server
(`_utils/geocode.js`); one with only a town gets no map until it is given
a street or coordinates.

## Request flow

1. **SSR.** `server-render`'s `onPageLoad` calls `serverRenderer.js`. It loads
   the site, the page titles and the published locations, resolves the
   visitor's language, runs React Router's static handler against the route
   table and renders to a string. Theme CSS variables and Stitches CSS are
   inlined in `<head>`.
2. **Hydration.** `imports/startup/client/index.jsx` waits for i18next, calls
   the same bootstrap methods over DDP, builds a browser router with the
   same route table and hydrates `#root`. The site itself is created by the
   server on first start (`imports/startup/server/bootstrap.ts`); if there
   is still none, a short note pointing to the settings renders instead.
3. **Navigation.** Routes declare loaders (`imports/loaders.js`) that call
   Meteor methods through the `call()` wrapper. Components read loader data
   with `useLoaderData()` and global state with jotai atoms. Mutations call
   methods directly and then revalidate.
4. **Realtime.** Only the current user document, memberships and chats
   use publications; everything else is request/response.

Route components that are not needed for public SSR (admin, auth, profile,
messages) are code-split with `@loadable/component`. After a deploy the
client detects the new bundle and reloads at the next idle navigation.

## Authentication

People log in by email only (`imports/api/users/emailLogin.js`): `/login`
asks for an address, `requestLoginCode` mails a six-digit code and a
one-click link (`/login?token=…`), and a custom `emailLogin` login handler
checks either. Codes are stored hashed in `loginCodes`, last 15 minutes, work
once and allow five wrong guesses. An address with no account is not signed
up by its code alone: the handler answers `account-not-found` and leaves the
code unspent, the page asks the person to confirm and accept the terms
(`ConfirmSignup`), and only the resubmitted code with
`createAccount: { acceptedTerms: true }` creates the account (generated
username, `termsAcceptedAt`, participant membership) and lands on
`/welcome`; no welcome email is sent. `/login` and `/register` run the same flow with
different wording; `/forgot-password` and `/reset-password/:token` show the
login form.

### Aliases

An alias is an organizer profile without a login, which admins publish as
(`imports/api/users/user.alias.js`): an ordinary user document with
`isAlias: true` and no `emails`, plus a contributor membership with
`isOrganizer`. Because it is a user, its page, the organizer listing and
every "who organizes this" check work unchanged; because it has no address,
nobody can log in as it and no email reaches it. `emails` is therefore
optional in the user schema, and code that reads `emails[0]` must allow for
it being absent.

Every admin may choose any alias wherever an organizer is chosen (event
author and co-organizers, place managers, a mirror's organizer). Other
organizers are not offered aliases and cannot add one
(`withoutNewAliases` in `user.roles.js`), though saving keeps one already
there. An alias cannot be viewed as or given another role.

`convertAliasToAccount` turns an alias into a real account by giving the
same document an email address and `invitedAt`, and mails an invitation
(`inviteEmail.js`). Until its owner has logged in once there is no
`termsAcceptedAt`, and the login handler treats it like an address
without an account: `account-not-found` with `details.invited`, then
`ConfirmSignup` in its "take over" wording, then
`createAccount: { acceptedTerms: true }`.

Passwords are kept only for administrators, as a way in if mail stops
working: `/login?losenord` shows a username/password
form (behind a small grey link under the login panel), and `imports/api/users/passwordLogin.js` refuses password logins and
resets for anyone who is not an admin. Accounts cannot be created from the
browser (`forbidClientAccountCreation`); the first admin is made by the
server on first start, from `site.admin` in the settings, with a generated
password printed once to the log.

## Media storage

Uploads are sent to the server as base64 over a method call. Images are
processed with Sharp into four WebP variants (thumb, small, medium, full)
plus a PNG rendition for logos, then written under `media.storagePath` in
`images/<user>/<id>/`. Documents go to `documents/<user>/<id>/<filename>`.
`imports/startup/server/media.ts` serves them under `/media/*` with
immutable caching; anything that a browser could execute as a page is
served as a download with `nosniff`. Records are kept in the `images` and
`documents` collections, and content documents store the variant URLs.

A one-off admin method, `media.migrateFromS3`, moves files from the
previous S3 buckets and rewrites stored URLs.

## Email

SMTP settings come from `mailCredentials.smtp`. Sending goes through the
`sendEmail` method family in `imports/api/_utils/services/mails/`. Templates
are still hand-written HTML strings in `activity.mails.js`,
`group.mails.js` and `templates.mails.ts`; the newsletter preview uses React
Email. User-supplied scalars must be passed through
`imports/api/_utils/escapeHtml.js` before interpolation.

## Notifications

`imports/api/notifications/` holds what the site tells people outside the
page: push notifications, updates about events and the mailing list's
opt-outs. Each person chooses under Profile → Notifications
(`/admin/my-profile/notifications`); the choices are `notificationPrefs` on
the user (newsletter off, event updates by email and push on, by default).

- **Web Push** is sent with the `web-push` package (`webPush.ts`: RFC 8291
  encryption, RFC 8292 VAPID). The VAPID key pair and the secret
  that signs unsubscribe links are made on first use and kept in the
  server-only `serverKeys` collection; replacing the VAPID pair orphans
  every browser's subscription. Browsers subscribe through
  `imports/ui/utils/webPush.ts` and the service worker `public/sw.js`, which
  only shows notifications and caches nothing. One `pushSubscriptions`
  document per browser; the push service's 404/410 removes it. iPhones and
  iPads allow push only once the site is added to the home screen, hence
  the manifest at `/manifest.webmanifest`.
- **Event updates** go to everyone signed up for any date of an event and
  everyone following it (`activityFollows`), by email and/or push as each
  chose; an address without an account gets email. The organizer sends a
  message from the event page's organizer tools (at most five a day), and a
  change of time or place in `updateActivity` is told five minutes after
  the last save (`scheduleChangeNotice`: queued in `activityChangeNotices`
  and sent by a loop every 30 seconds, so a restart loses nothing).
  Messages are logged in `activityUpdates` and shown on the event page.
- **The newsletter** (`sendNewsletter`) goes only to people who said yes on
  their profile. Newsletters and event updates carry a signed unsubscribe
  link (`/unsubscribe/<token>`, which asks for a click) and RFC 8058
  `List-Unsubscribe` one-click headers (`POST /unsubscribe-now/<token>`).

## Visitor statistics

The site counts its own visits (`imports/api/stats`); there is no outside
analytics service and no cookie. When the router has opened a page the
browser calls `trackPage` (`imports/ui/utils/stats.ts`, started at boot),
and again for a press on share, "add to calendar" or a link away from the
site. The server keeps one `pageStats` document per day and page, plus one
for the whole site (`path: '*'`), holding only numbers. An address counts
as its first two parts, and an event opened from the calendar as the event.
Admins, an event's own organizers, bots that name themselves and addresses
outside the listed sections are not counted.

The first page of a visit also says where the visit came from: the host of
`document.referrer` (never its path), or the link's `utm_source`, or
nothing. The server folds the common services' many hosts into one name
(`sourceOf`) and counts it in `sourceStats`, one document per day, source
and page the visit began on. A reload or a page reached from the site
itself is not a new visit.

Visitors are told apart within a day by a hash of the day's salt, the IP
address and the user agent (`statVisitors`, `statSalts`). Both collections
have a TTL index of two days, so a hash cannot be made again or traced to
an address afterwards, and "visitors" over a longer period is each day's
visitors added up. The privacy policy in `help.yml` describes this; change
it together with the code.

Admins read the numbers at `/admin/statistics` (`getSiteStats`); an
event's organizers see their event's in its tools section
(`getActivityStats`) and a view count in the overview's upcoming list.

## Internationalisation

i18next loads YAML from `public/i18n/<lang>/<ns>.yml` over HTTP with
`js-yaml`. The client detects the language from the query string, cookie,
localStorage and browser settings; the server mirrors that order from the
request (`imports/api/_utils/i18n/serverI18n.js`) and renders with a
per-request clone of the i18n instance. `npm run check:i18n` verifies that
all languages have the same keys.

## Data migrations

One-off mongosh scripts live in `scripts/migrations/`. The file `ORDER` there
lists them in the order they run; a production deploy runs the ones the
database has not recorded in its `dataMigrations` collection (see
`deploy/production/README.md`), except those marked `manual`, which are run by
hand. CI checks that every script is listed (`npm run check:migrations`) and
runs them all twice against an empty MongoDB. `2026-09-single-site.mongosh.js` moved an existing multi-tenant
database to this model: it renamed `hosts` to `site`, removed the `host`
fields, dropped the platform and SSO collections and rebuilt the
memberships indexes.
`2026-10-addresses-and-contacts.mongosh.js` gave every resource a structured
address (read from its description where possible), turned activities'
free-text addresses into address objects and gave every group its
author's contact details.

## Security model in brief

- All client access to data goes through methods; there are no `allow`/`deny`
  rules and no `insecure` or `autopublish` packages.
- Methods check `Meteor.userAsync()`, then role via `user.roles.js`, then
  query by `_id`.
- Argument shapes are validated with `check()` where the payload is a
  primitive or a small object; free-form form values are filtered of
  `_id` and author fields before `$set`; an activity's `locationId` is
  always derived on the server when it has a resource.
- DDP rate limits (`imports/startup/server/rateLimits.js`) cap email-sending,
  account, login and upload methods per connection.
- Uploaded files are never served with an executable content type.
