import config from '@plone/volto/registry';
import { getExternalSites } from '../../helpers/sites';
import messages from './messages';

/**
 * Schema of the external listing block: the standard listing schema (so the
 * `querystring` widget keeps using the *local* indexes and vocabularies) plus
 * a required "remote site" select as first field.
 */
const ExternalListingSchema = (props) => {
  const { intl } = props;
  const base = config.blocks.blocksConfig.listing.blockSchema(props);

  return {
    ...base,
    title: intl.formatMessage(messages.blockTitle),
    fieldsets: base.fieldsets.map((fieldset) =>
      fieldset.id === 'default'
        ? { ...fieldset, fields: ['externalSite', ...fieldset.fields] }
        : fieldset,
    ),
    properties: {
      externalSite: {
        title: intl.formatMessage(messages.externalSite),
        description: intl.formatMessage(messages.externalSiteDescription),
        choices: getExternalSites().map((site) => [
          site.id,
          site.title || site.id,
        ]),
        noValueOption: false,
      },
      ...base.properties,
    },
    required: [...(base.required || []), 'externalSite'],
  };
};

export default ExternalListingSchema;
