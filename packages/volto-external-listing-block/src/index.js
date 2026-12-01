import worldSVG from '@plone/volto/icons/world.svg';
import ExternalListingView from './components/ExternalListing/View';
import ExternalListingEdit from './components/ExternalListing/Edit';
import ExternalListingSchema from './components/ExternalListing/schema';
import getExternalListingAsyncData from './components/ExternalListing/getAsyncData';
import externalListingMiddleware from './middleware/externalListing';
import externalListingReducer from './reducers/externalListing';
import { SETTINGS_KEY, getExternalSites } from './helpers/sites';

const applyConfig = (config) => {
  config.settings[SETTINGS_KEY] = {
    // [{ id: 'site-a', title: 'Site A', url: 'https://a.example.org' }]
    // optional `apiUrl` (default: `<url>/++api++`)
    sites: [],
    // Timeout (ms) of the query on the remote site
    timeout: 5000,
    ...config.settings[SETTINGS_KEY],
  };

  const listing = config.blocks.blocksConfig.listing;

  config.blocks.blocksConfig.externalListing = {
    id: 'externalListing',
    title: 'External listing',
    icon: worldSVG,
    group: 'common',
    view: ExternalListingView,
    edit: ExternalListingEdit,
    blockSchema: ExternalListingSchema,
    getAsyncData: getExternalListingAsyncData,
    sidebarTab: 1,
    // Same array as the listing: the variations only decide how results are
    // rendered, the query is run on the remote site by the add-on middleware.
    variations: listing?.variations || [],
    noResultsComponent: listing?.noResultsComponent,
    // Hide the block from the chooser until at least one site is configured
    restricted: () => getExternalSites().length === 0,
  };

  // Must run before Volto's `api` middleware to intercept the marker requests
  config.settings.storeExtenders = [
    ...(config.settings.storeExtenders || []),
    (stack) => [externalListingMiddleware, ...stack],
  ];

  config.addonReducers = {
    ...config.addonReducers,
    externalListing: externalListingReducer,
  };

  return config;
};

export default applyConfig;
