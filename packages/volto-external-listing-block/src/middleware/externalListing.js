import {
  getApiUrl,
  getExternalSite,
  getSettings,
  parseMarkerPath,
} from '../helpers/sites';

export const GET_QUERYSTRING_RESULTS = 'GET_QUERYSTRING_RESULTS';
export const SET_EXTERNAL_LISTING_ERROR = 'SET_EXTERNAL_LISTING_ERROR';

const DEFAULT_TIMEOUT = 5000;
const EMPTY_RESULT = { items: [], items_total: 0, batching: {} };

const fetchRemote = async (url, { method, data, timeout }) => {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeout)
    : null;

  try {
    const isPost = method === 'POST';
    const response = await fetch(url, {
      method,
      // Anonymous request: never send the local auth cookie/token to a
      // different site.
      credentials: 'omit',
      headers: {
        Accept: 'application/json',
        // Content-Type is only set when there is a body, a GET with it would
        // trigger a needless CORS preflight.
        ...(isPost ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(isPost ? { body: JSON.stringify(data ?? {}) } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} ${response.statusText || ''}`.trim(),
      );
    }

    const result = await response.json();
    if (!result || !Array.isArray(result.items)) {
      throw new Error('Unexpected response: missing "items"');
    }
    return result;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Redux middleware that serves `GET_QUERYSTRING_RESULTS` actions whose request
 * path is an external-listing marker path (see `buildMarkerPath`) by querying
 * the remote site directly, instead of going through Volto's `Api` helper.
 *
 * Why not the Volto Api helper: it always sends the local `Authorization`
 * token, adds the local `x-forwarded-*` headers in SSR and a connection
 * failure in SSR would make the whole page render `ConnectionRefusedView`.
 *
 * It must be placed *before* Volto's `api` middleware. Every other action is
 * passed through untouched. Failures never reject: they are stored as an
 * empty result plus an error in the `externalListing` reducer, so the listing
 * block closes its loader and the rest of the page keeps working.
 */
const externalListingMiddleware = () => (next) => (action) => {
  if (
    typeof action === 'function' ||
    action?.type !== GET_QUERYSTRING_RESULTS ||
    !action.request ||
    Array.isArray(action.request)
  ) {
    return next(action);
  }

  const { request, type, ...rest } = action;
  const marker = parseMarkerPath(request.path);
  if (!marker) return next(action);

  next({ ...rest, type: `${type}_PENDING` });

  const site = getExternalSite(marker.siteId);

  const run = async () => {
    if (!site) {
      throw new Error(
        `External site "${marker.siteId}" is not defined in the add-on config`,
      );
    }
    const timeout = getSettings().timeout ?? DEFAULT_TIMEOUT;
    // `method: 'get'` in the site config sends the query as a `?query=` GET
    // parameter (like Volto's `querystringSearchGet`). A GET with only the
    // `Accept` header is a CORS "simple request": no preflight, so it works
    // with remotes that only send `Access-Control-Allow-Origin`.
    const isGet = request.op === 'get' || site.method?.toLowerCase() === 'get';
    const suffix =
      isGet && request.op !== 'get'
        ? `/@querystring-search?query=${encodeURIComponent(
            JSON.stringify(request.data ?? {}),
          )}`
        : marker.suffix;
    return fetchRemote(`${getApiUrl(site)}${suffix}`, {
      method: isGet ? 'GET' : 'POST',
      data: request.data,
      timeout,
    });
  };

  return run().then(
    (result) => next({ ...rest, result, type: `${type}_SUCCESS` }),
    (error) => {
      // eslint-disable-next-line no-console
      console.error(
        `[volto-external-listing-block] query on "${marker.siteId}" failed:`,
        error,
      );
      next({
        type: SET_EXTERNAL_LISTING_ERROR,
        subrequest: action.subrequest,
        error: error?.message || String(error),
      });
      // Resolve as an empty result: `ListingBody` keeps its loader until the
      // subrequest is `loaded`.
      return next({
        ...rest,
        result: EMPTY_RESULT,
        type: `${type}_SUCCESS`,
      });
    },
  );
};

export default externalListingMiddleware;
