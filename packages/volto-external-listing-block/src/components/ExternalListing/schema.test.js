import config from '@plone/volto/registry';
import ExternalListingSchema from './schema';
import { SETTINGS_KEY } from '../../helpers/sites';

const intl = { formatMessage: ({ defaultMessage }) => defaultMessage };

describe('ExternalListingSchema', () => {
  beforeEach(() => {
    config.set('settings', {
      ...config.settings,
      [SETTINGS_KEY]: {
        sites: [
          { id: 'site-a', title: 'Site A', url: 'https://a.example.org' },
          { id: 'site-b', url: 'https://b.example.org' },
        ],
      },
    });
    config.set('blocks', {
      blocksConfig: {
        listing: {
          showLinkMore: false,
          blockSchema: () => ({
            title: 'Listing',
            fieldsets: [
              {
                id: 'default',
                title: 'Default',
                fields: ['headline', 'querystring'],
              },
            ],
            properties: {
              headline: { title: 'Headline' },
              querystring: { title: 'Query', widget: 'querystring' },
            },
            required: [],
          }),
        },
      },
    });
  });

  it('adds a required remote site select as first field', () => {
    const schema = ExternalListingSchema({ intl });

    expect(schema.fieldsets[0].fields).toEqual([
      'externalSite',
      'headline',
      'querystring',
    ]);
    expect(schema.required).toContain('externalSite');
    expect(schema.properties.externalSite.choices).toEqual([
      ['site-a', 'Site A'],
      ['site-b', 'site-b'],
    ]);
  });

  it('keeps the listing fields, with the querystring widget', () => {
    const schema = ExternalListingSchema({ intl });

    expect(schema.properties.querystring.widget).toBe('querystring');
    expect(schema.properties.headline.title).toBe('Headline');
    expect(schema.title).toBe('External listing');
  });

  it('does not mutate the listing schema', () => {
    const listing = config.blocks.blocksConfig.listing;
    ExternalListingSchema({ intl });
    expect(listing.blockSchema().fieldsets[0].fields).toEqual([
      'headline',
      'querystring',
    ]);
  });
});
