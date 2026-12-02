import config from '@plone/volto/registry';
import externalListingMiddleware from './externalListing';
import { SETTINGS_KEY, buildMarkerPath } from '../helpers/sites';

const marker = buildMarkerPath('site-a');

const setup = () => {
  const next = jest.fn((action) => action);
  const run = externalListingMiddleware({})(next);
  return { next, run };
};

const queryAction = (overrides = {}) => ({
  type: 'GET_QUERYSTRING_RESULTS',
  subrequest: 'uid-block',
  request: {
    op: 'post',
    path: `${marker}/@querystring-search`,
    data: { query: [{ i: 'portal_type', o: 'x', v: ['Document'] }], b_size: 5 },
  },
  ...overrides,
});

describe('externalListingMiddleware', () => {
  let errorSpy;

  beforeEach(() => {
    config.set('settings', {
      ...config.settings,
      [SETTINGS_KEY]: {
        timeout: 1000,
        sites: [{ id: 'site-a', title: 'A', url: 'https://a.example.org' }],
      },
    });
    global.fetch = jest.fn();
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
    delete global.fetch;
  });

  it('passes through thunks and unrelated actions', () => {
    const { next, run } = setup();
    const thunk = () => {};
    const other = { type: 'GET_CONTENT', request: { op: 'get', path: '/a' } };
    const local = queryAction({
      request: { op: 'post', path: '/news/@querystring-search', data: {} },
    });
    const noRequest = { type: 'GET_QUERYSTRING_RESULTS_SUCCESS' };

    [thunk, other, local, noRequest].forEach((action) => run(action));

    expect(next.mock.calls.map(([a]) => a)).toEqual([
      thunk,
      other,
      local,
      noRequest,
    ]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('runs the query anonymously on the remote site', async () => {
    const result = {
      items: [{ '@id': 'https://a.example.org/x' }],
      items_total: 1,
    };
    global.fetch.mockResolvedValue({ ok: true, json: async () => result });
    const { next, run } = setup();
    const action = queryAction();

    await run(action);

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe('https://a.example.org/++api++/@querystring-search');
    expect(options.method).toBe('POST');
    expect(options.credentials).toBe('omit');
    expect(options.headers.Authorization).toBeUndefined();
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual(action.request.data);

    expect(next.mock.calls.map(([a]) => a)).toEqual([
      { type: 'GET_QUERYSTRING_RESULTS_PENDING', subrequest: 'uid-block' },
      {
        type: 'GET_QUERYSTRING_RESULTS_SUCCESS',
        subrequest: 'uid-block',
        result,
      },
    ]);
  });

  it('supports the GET variant without body nor content type', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], items_total: 0 }),
    });
    const { run } = setup();

    await run(
      queryAction({
        request: {
          op: 'get',
          path: `${marker}/@querystring-search?query=%7B%7D`,
          data: null,
        },
      }),
    );

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe(
      'https://a.example.org/++api++/@querystring-search?query=%7B%7D',
    );
    expect(options.method).toBe('GET');
    expect(options.body).toBeUndefined();
    expect(options.headers['Content-Type']).toBeUndefined();
  });

  it('sends the query as GET parameter when the site has method "get"', async () => {
    config.set('settings', {
      ...config.settings,
      [SETTINGS_KEY]: {
        timeout: 1000,
        sites: [{ id: 'site-a', url: 'https://a.example.org', method: 'GET' }],
      },
    });
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], items_total: 0 }),
    });
    const { run } = setup();
    const action = queryAction();

    await run(action);

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe(
      `https://a.example.org/++api++/@querystring-search?query=${encodeURIComponent(
        JSON.stringify(action.request.data),
      )}`,
    );
    expect(options.method).toBe('GET');
    expect(options.body).toBeUndefined();
    // no Content-Type: the request stays a CORS "simple request" (no preflight)
    expect(options.headers['Content-Type']).toBeUndefined();
  });

  it.each([
    ['network error', () => global.fetch.mockRejectedValue(new Error('CORS'))],
    [
      'http error',
      () =>
        global.fetch.mockResolvedValue({
          ok: false,
          status: 500,
          statusText: 'Boom',
        }),
    ],
    [
      'invalid body',
      () =>
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({}) }),
    ],
  ])('resolves with an empty result on %s', async (_, arrange) => {
    arrange();
    const { next, run } = setup();

    await expect(run(queryAction())).resolves.toBeDefined();

    const actions = next.mock.calls.map(([a]) => a);
    expect(actions[0].type).toBe('GET_QUERYSTRING_RESULTS_PENDING');
    expect(actions[1]).toMatchObject({
      type: 'SET_EXTERNAL_LISTING_ERROR',
      subrequest: 'uid-block',
    });
    expect(actions[1].error).toBeTruthy();
    expect(actions[2]).toEqual({
      type: 'GET_QUERYSTRING_RESULTS_SUCCESS',
      subrequest: 'uid-block',
      result: { items: [], items_total: 0, batching: {} },
    });
  });

  it('resolves with an empty result for an unknown site', async () => {
    const { next, run } = setup();

    await run(
      queryAction({
        request: {
          op: 'post',
          path: `${buildMarkerPath('nope')}/@querystring-search`,
          data: {},
        },
      }),
    );

    expect(global.fetch).not.toHaveBeenCalled();
    expect(next.mock.calls[1][0].type).toBe('SET_EXTERNAL_LISTING_ERROR');
    expect(next.mock.calls[2][0].result.items).toEqual([]);
  });

  it('aborts the request after the configured timeout', async () => {
    jest.useFakeTimers();
    try {
      global.fetch.mockImplementation(
        (url, { signal }) =>
          new Promise((resolve, reject) => {
            signal.addEventListener('abort', () =>
              reject(new Error('aborted')),
            );
          }),
      );
      const { next, run } = setup();

      const promise = run(queryAction());
      jest.advanceTimersByTime(1000);
      await promise;

      expect(next.mock.calls[1][0]).toMatchObject({
        type: 'SET_EXTERNAL_LISTING_ERROR',
        error: 'aborted',
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
