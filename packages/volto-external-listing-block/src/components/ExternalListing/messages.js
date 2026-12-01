import { defineMessages } from 'react-intl';

const messages = defineMessages({
  blockTitle: {
    id: 'External listing',
    defaultMessage: 'External listing',
  },
  externalSite: {
    id: 'Remote site',
    defaultMessage: 'Remote site',
  },
  externalSiteDescription: {
    id: 'The query is executed on this site. Query criteria and their values come from the local site.',
    defaultMessage:
      'The query is executed on this site. Query criteria and their values come from the local site.',
  },
  previewFrom: {
    id: 'Results preview from {site}',
    defaultMessage: 'Results preview from {site}',
  },
  noSite: {
    id: 'Select the remote site to query in the block sidebar.',
    defaultMessage: 'Select the remote site to query in the block sidebar.',
  },
  unknownSite: {
    id: 'The site "{site}" is not defined in the configuration anymore. Select another remote site.',
    defaultMessage:
      'The site "{site}" is not defined in the configuration anymore. Select another remote site.',
  },
  noQuery: {
    id: 'Add at least one query criterion in the block sidebar.',
    defaultMessage: 'Add at least one query criterion in the block sidebar.',
  },
  remoteError: {
    id: 'The remote site could not be queried: {error}',
    defaultMessage: 'The remote site could not be queried: {error}',
  },
});

export default messages;
