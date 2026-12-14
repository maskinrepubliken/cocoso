import { Meteor } from 'meteor/meteor';

// Visitor statistics, the browser's half: tell the server that a page was
// opened or something on it pressed. The server counts (imports/api/stats)
// and keeps nothing about who; no cookie or id is set here. Never throws
// and never waits: statistics must not get in a visitor's way.
export type StatKind = 'view' | 'share' | 'calendar' | 'link';

export function track(kind: StatKind = 'view', from?: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  Meteor.callAsync('trackPage', window.location.pathname, kind, from).catch(
    () => undefined
  );
}

// Where this visit came from, for its first page: the word the link was
// tagged with (?utm_source=nyhetsbrev), else the name of the site the link
// was on, else '' (typed, a bookmark, or an app that does not say). Only
// the site's name is sent, never the address of the page there. Undefined
// when the page was reached from the site itself, or loaded again.
function arrivedFrom(): string | undefined {
  const [navigation] = (window.performance?.getEntriesByType?.('navigation') ||
    []) as PerformanceNavigationTiming[];
  if (navigation && navigation.type !== 'navigate') {
    return undefined;
  }
  const tagged = new URLSearchParams(window.location.search).get('utm_source');
  if (tagged) {
    return tagged;
  }
  if (!document.referrer) {
    return '';
  }
  try {
    const { hostname } = new URL(document.referrer);
    return hostname === window.location.hostname ? undefined : hostname;
  } catch {
    return '';
  }
}

interface RouterLike {
  state: { location: { pathname: string } };
  subscribe: (
    listener: (state: {
      location: { pathname: string };
      navigation: { state: string };
    }) => void
  ) => unknown;
}

/**
 * Count every page opened: the one the visit starts on, and each one
 * navigated to. A change of only the query (a filter, a dialog) is the same
 * page. The first one says where the visit came from. Also counts presses
 * on links away from the site and on "add to calendar", wherever on the
 * page they are.
 */
export function watchPages(router: RouterLike): void {
  let counted = router.state.location.pathname;
  track('view', arrivedFrom());

  router.subscribe((state) => {
    const { pathname } = state.location;
    if (state.navigation.state === 'idle' && pathname !== counted) {
      counted = pathname;
      track('view');
    }
  });

  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as
        | HTMLAnchorElement
        | null
        | undefined;
      if (!link) {
        return;
      }
      if (link.download?.endsWith('.ics')) {
        track('calendar');
      } else if (
        /^https?:$/.test(link.protocol) &&
        link.host !== window.location.host
      ) {
        track('link');
      }
    },
    true
  );
}
