import { Meteor } from 'meteor/meteor';
import React from 'react';
import { onPageLoad } from 'meteor/server-render';
import { Autoupdate } from 'meteor/autoupdate';
import { Tracker } from 'meteor/tracker';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import appRoutes from '/imports/appRoutes';
import i18n, { getChosenLang, setDayjsLocale } from '/imports/startup/i18n';
import { resolveSeason } from '/imports/api/_utils/season';
import { applyFeatures } from '/imports/api/_utils/features';
import { watchPages } from '/imports/ui/utils/stats';

// Meteor's `autoupdate` package tracks whether the server has a newer client
// bundle than the one this tab is running (e.g. after a deploy). Lazily
// loaded routes (loadable()/import()) fetch their chunk from the server keyed
// to the currently loaded bundle version, so once the server has moved on,
// those fetches start failing with "Cannot find module" until the page
// reloads. Rather than reacting to that crash, reload proactively the next
// time navigation goes idle after a new bundle is detected — i.e. right
// after the user finishes a route transition, not while they're mid-edit on
// the current page.
function reloadOnNextIdleAfterUpdate(router) {
  let staleClientDetected = false;
  let wasNavigating = false;

  Tracker.autorun(() => {
    if (Autoupdate.newClientAvailable()) {
      staleClientDetected = true;
    }
  });

  router.subscribe((state) => {
    const isNavigating = state.navigation.state !== 'idle';

    if (staleClientDetected && wasNavigating && !isNavigating) {
      window.location.reload();
    }

    wasNavigating = isNavigating;
  });
}

onPageLoad(async () => {
  const container = document.getElementById('root');

  // i18next's own init (which runs the LanguageDetector plugin, resolving
  // the same querystring/cookie signals serverRenderer.js used) needs to
  // finish before anything mounts — otherwise the client's first render
  // could pick a different language than the server sent, causing exactly
  // the flash-of-English-then-real-language this was meant to fix.
  if (!i18n.isInitialized) {
    await new Promise((resolve) => i18n.on('initialized', resolve));
  }

  const site = await Meteor.callAsync('getSite');
  const pageTitles = await Meteor.callAsync('getPageTitles');
  const locations = await Meteor.callAsync('getLocations');

  // The site is created by the server from settings.site on first start
  // (imports/startup/server/bootstrap.ts); there is no setup page.
  if (!site) {
    const root = createRoot(container);
    root.render(
      <p style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
        The site is not set up yet: set <code>site</code> in the settings and
        restart the server. See docs/CONFIGURATION.md.
      </p>
    );
    return;
  }

  // Start in the language the server rendered in: the querystring, else
  // the visitor's pick, else the site's language (resolveLang in
  // serverI18n.js).
  const hasLangParam = new URLSearchParams(window.location.search).has('lng');
  const startLang = getChosenLang() || site.settings?.lang;
  if (startLang && !hasLangParam && i18n.language !== startLang) {
    await i18n.changeLanguage(startLang);
  }
  setDayjsLocale(i18n.language);

  const props = {
    siteDoc: site,
    pageTitles,
    locations,
    // The same season the server rendered with: the clock, or ?season=
    season: resolveSeason(
      new URLSearchParams(window.location.search).get('season'),
      undefined,
      site.settings?.season
    ),
  };

  // The sections switched on, as the server rendered them: the routes
  // depend on them. A change made later shows after a reload.
  applyFeatures(site.features);
  const router = createBrowserRouter(appRoutes(props));
  reloadOnNextIdleAfterUpdate(router);
  watchPages(router);

  hydrateRoot(container, <RouterProvider router={router} />);
});
