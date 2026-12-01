import config from '@plone/volto/registry';

export const SETTINGS_KEY = '@redturtle/volto-external-listing-block';

// Site ids end up in a marker path, so keep them URL/regexp safe.
const SITE_ID_RE = /^[a-z0-9_-]+$/;
const MARKER_PREFIX = '/@@external-listing--';
const MARKER_RE =
  /\/@@external-listing--([a-z0-9_-]+)(\/@querystring-search.*)$/;

export const getSettings = () => config.settings?.[SETTINGS_KEY] || {};

/**
 * Sites defined in `config.settings['@redturtle/volto-external-listing-block'].sites`.
 * Always read at runtime: projects define the sites after the add-on config
 * has been applied. Entries with a missing/invalid id or url are ignored.
 */
export const getExternalSites = () =>
  (getSettings().sites || []).filter(
    (site) =>
      site &&
      typeof site.id === 'string' &&
      SITE_ID_RE.test(site.id) &&
      (site.apiUrl || site.url),
  );

export const getExternalSite = (id) =>
  getExternalSites().find((site) => site.id === id);

const stripTrailingSlash = (url) => url.replace(/\/+$/, '');

/**
 * Base URL of the remote REST API (the one that serves `/@querystring-search`).
 * Defaults to `<url>/++api++`, override it with `apiUrl` when the remote
 * site is served differently (e.g. a plain Plone Classic backend).
 */
export const getApiUrl = (site) =>
  stripTrailingSlash(site.apiUrl ?? `${stripTrailingSlash(site.url)}/++api++`);

/**
 * Marker path handed to Volto's `ListingBody` instead of a content path.
 * The `getQueryStringResults` action then builds
 * `<marker>/@querystring-search`, which the add-on middleware recognises.
 */
export const buildMarkerPath = (siteId) => `${MARKER_PREFIX}${siteId}`;

/**
 * Returns `{ siteId, suffix }` when `path` is a marker request path,
 * `null` otherwise. `suffix` is the `/@querystring-search[?query=...]` part.
 * It is intentionally not anchored at the start: newer Volto versions may
 * prefix the path (e.g. with the site subpath).
 */
export const parseMarkerPath = (path) => {
  if (typeof path !== 'string') return null;
  const match = path.match(MARKER_RE);
  return match ? { siteId: match[1], suffix: match[2] } : null;
};
