import config from '@plone/volto/registry';
import { getBaseUrl } from '@plone/volto/helpers/Url/Url';
import { runtimeConfig } from '@plone/volto/runtime_config';
import {
  ENV_SITES_KEY,
  SETTINGS_KEY,
  buildMarkerPath,
  getApiUrl,
  getExternalSite,
  getExternalSites,
  parseMarkerPath,
} from './sites';

jest.mock('@plone/volto/runtime_config', () => ({ runtimeConfig: {} }));

describe('sites helpers', () => {
  afterEach(() => {
    delete runtimeConfig[ENV_SITES_KEY];
  });

  beforeEach(() => {
    config.set('settings', {
      ...config.settings,
      nonContentRoutes: ['/edit', '/search', /\?.*$/],
      [SETTINGS_KEY]: {
        sites: [
          { id: 'site-a', title: 'Site A', url: 'https://a.example.org/' },
          { id: 'b_2', url: 'https://b.example.org', apiUrl: 'https://api.b/' },
          { id: 'Bad Id', url: 'https://bad.example.org' },
          { id: 'no-url' },
        ],
      },
    });
  });

  it('keeps only valid sites', () => {
    expect(getExternalSites().map((site) => site.id)).toEqual([
      'site-a',
      'b_2',
    ]);
    expect(getExternalSite('site-a').title).toBe('Site A');
    expect(getExternalSite('Bad Id')).toBeUndefined();
  });

  it('returns no sites when nothing is configured', () => {
    config.set('settings', { ...config.settings, [SETTINGS_KEY]: undefined });
    expect(getExternalSites()).toEqual([]);
  });

  describe('RAZZLE_EXTERNAL_LISTING_SITES env var', () => {
    let errorSpy;

    beforeEach(() => {
      errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      errorSpy.mockRestore();
    });

    it('adds sites that are not in the config', () => {
      runtimeConfig[ENV_SITES_KEY] = JSON.stringify([
        { id: 'env-site', title: 'Env', url: 'https://env.example.org' },
      ]);

      expect(getExternalSites().map((site) => site.id)).toEqual([
        'site-a',
        'b_2',
        'env-site',
      ]);
    });

    it('merges by id, the env var wins and the config keeps the rest', () => {
      config.set('settings', {
        ...config.settings,
        [SETTINGS_KEY]: {
          sites: [
            { id: 'cds', title: 'CdS' },
            { id: 'other', url: 'https://o' },
          ],
        },
      });
      runtimeConfig[ENV_SITES_KEY] = JSON.stringify([
        { id: 'cds', url: 'https://staging.example.org' },
        { id: 'other', url: 'https://o-staging' },
      ]);

      expect(getExternalSites()).toEqual([
        { id: 'cds', title: 'CdS', url: 'https://staging.example.org' },
        { id: 'other', url: 'https://o-staging' },
      ]);
    });

    it('follows changes of the env var', () => {
      runtimeConfig[ENV_SITES_KEY] = JSON.stringify([
        { id: 'site-a', url: 'https://one.example.org' },
      ]);
      expect(getExternalSite('site-a').url).toBe('https://one.example.org');

      runtimeConfig[ENV_SITES_KEY] = JSON.stringify([
        { id: 'site-a', url: 'https://two.example.org' },
      ]);
      expect(getExternalSite('site-a').url).toBe('https://two.example.org');
    });

    it.each([
      ['malformed JSON', '[{"id": "x"'],
      ['not an array', '{"id":"x","url":"https://x"}'],
    ])('ignores the env var when it is %s', (_, raw) => {
      runtimeConfig[ENV_SITES_KEY] = raw;

      expect(getExternalSites().map((site) => site.id)).toEqual([
        'site-a',
        'b_2',
      ]);
      expect(errorSpy).toHaveBeenCalledTimes(1);
    });

    it('skips env entries with an invalid id or without url', () => {
      runtimeConfig[ENV_SITES_KEY] = JSON.stringify([
        { id: 'Bad Id', url: 'https://x' },
        { id: 'no-url' },
        null,
        { id: 'ok', url: 'https://ok' },
      ]);

      expect(getExternalSites().map((site) => site.id)).toEqual([
        'site-a',
        'b_2',
        'ok',
      ]);
    });
  });

  it('builds the api url from url or apiUrl', () => {
    expect(getApiUrl(getExternalSite('site-a'))).toBe(
      'https://a.example.org/++api++',
    );
    expect(getApiUrl(getExternalSite('b_2'))).toBe('https://api.b');
  });

  it('roundtrips the marker path', () => {
    const marker = buildMarkerPath('site-a');
    expect(marker).toBe('/@@external-listing--site-a');
    expect(parseMarkerPath(`${marker}/@querystring-search`)).toEqual({
      siteId: 'site-a',
      suffix: '/@querystring-search',
    });
  });

  it('parses the get variant and prefixed paths', () => {
    expect(
      parseMarkerPath(
        '/subpath/@@external-listing--b_2/@querystring-search?query=%7B%7D',
      ),
    ).toEqual({
      siteId: 'b_2',
      suffix: '/@querystring-search?query=%7B%7D',
    });
  });

  it('ignores any other path', () => {
    expect(parseMarkerPath('/news/@querystring-search')).toBeNull();
    expect(parseMarkerPath('/@@external-listing--a')).toBeNull();
    expect(parseMarkerPath(undefined)).toBeNull();
  });

  it('survives Volto getBaseUrl untouched', () => {
    ['site-a', 'edit', 'search', 'b_2'].forEach((id) => {
      expect(getBaseUrl(buildMarkerPath(id))).toBe(buildMarkerPath(id));
    });
  });
});
