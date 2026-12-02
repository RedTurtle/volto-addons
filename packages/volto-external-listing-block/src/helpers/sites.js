import config from '@plone/volto/registry';
import { runtimeConfig } from '@plone/volto/runtime_config';

export const SETTINGS_KEY = '@redturtle/volto-external-listing-block';
// Runtime environment variable with a JSON array of sites. Volto exposes every
// `RAZZLE_*` variable to the client at runtime (`window.env`), so the same
// build can point to different sites per installation (production, staging).
export const ENV_SITES_KEY = 'RAZZLE_EXTERNAL_LISTING_SITES';

// Site ids end up in a marker path, so keep them URL/regexp safe.
const SITE_ID_RE = /^[a-z0-9_-]+$/;
const MARKER_PREFIX = '/@@external-listing--';
const MARKER_RE =
  /\/@@external-listing--([a-z0-9_-]+)(\/@querystring-search.*)$/;

export const getSettings = () => config.settings?.[SETTINGS_KEY] || {};

let envSitesCache = { raw: undefined, sites: [] };

/** Sites from the `RAZZLE_EXTERNAL_LISTING_SITES` env var (JSON array). */
const getEnvSites = () => {
  const raw = runtimeConfig[ENV_SITES_KEY];
  if (raw === envSitesCache.raw) return envSitesCache.sites;

  let sites = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('it must be a JSON array');
      sites = parsed;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(
        `[volto-external-listing-block] ignoring invalid ${ENV_SITES_KEY}:`,
        error.message,
      );
    }
  }
  envSitesCache = { raw, sites };
  return sites;
};

/**
 * Merge by `id`, later entries override the fields of the earlier ones while
 * keeping the position of the first occurrence.
 */
const mergeSites = (...lists) => {
  const byId = new Map();
  lists.flat().forEach((site) => {
    if (site && typeof site.id === 'string') {
      byId.set(site.id, { ...byId.get(site.id), ...site });
    }
  });
  return [...byId.values()];
};

/**
 * Sites defined in `config.settings['@redturtle/volto-external-listing-block'].sites`
 * and in the `RAZZLE_EXTERNAL_LISTING_SITES` env var, merged by `id` (the env
 * var wins, so the project config can define ids/titles and each installation
 * its urls). Always read at runtime: projects define the sites after the
 * add-on config has been applied. Entries with an invalid id or without url
 * are ignored.
 */
export const getExternalSites = () =>
  mergeSites(getSettings().sites || [], getEnvSites()).filter(
    (site) => SITE_ID_RE.test(site.id) && (site.apiUrl || site.url),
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
