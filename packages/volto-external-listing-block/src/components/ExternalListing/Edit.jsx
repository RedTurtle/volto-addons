import React from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import isEqual from 'lodash/isEqual';
import SidebarPortal from '@plone/volto/components/manage/Sidebar/SidebarPortal';
import ListingBody from '@plone/volto/components/manage/Blocks/Listing/ListingBody';
import { withBlockExtensions } from '@plone/volto/helpers/Extensions';
import { buildMarkerPath } from '../../helpers/sites';
import { getBlockSite, getSubrequestId, hasQuery } from '../../helpers/block';
import Data from './Data';
import messages from './messages';

const Notice = ({ children }) => (
  <p className="items-preview external-listing-notice">{children}</p>
);

const Edit = React.memo(
  (props) => {
    const { data, onChangeBlock, block, selected } = props;
    const intl = useIntl();
    const site = getBlockSite(data);
    const subrequestId = getSubrequestId(props);
    const remoteError = useSelector(
      (state) => state.externalListing?.errors?.[subrequestId],
    );

    let preview;
    if (!data.externalSite) {
      preview = <Notice>{intl.formatMessage(messages.noSite)}</Notice>;
    } else if (!site) {
      preview = (
        <Notice>
          {intl.formatMessage(messages.unknownSite, {
            site: data.externalSite,
          })}
        </Notice>
      );
    } else if (!hasQuery(data)) {
      preview = <Notice>{intl.formatMessage(messages.noQuery)}</Notice>;
    } else {
      preview = (
        <>
          <p className="items-preview">
            {intl.formatMessage(messages.previewFrom, {
              site: site.title || site.id,
            })}
          </p>
          {remoteError && (
            <Notice>
              {intl.formatMessage(messages.remoteError, { error: remoteError })}
            </Notice>
          )}
          <ListingBody
            key={site.id}
            {...props}
            path={buildMarkerPath(site.id)}
            isEditMode
          />
        </>
      );
    }

    return (
      <>
        {preview}
        <SidebarPortal selected={selected}>
          <Data
            key={block}
            {...props}
            data={data}
            block={block}
            onChangeBlock={onChangeBlock}
          />
        </SidebarPortal>
      </>
    );
  },
  function areEquals(prevProps, nextProps) {
    return !(
      nextProps.selected !== prevProps.selected ||
      nextProps.index !== prevProps.index ||
      !isEqual(prevProps.data, nextProps.data)
    );
  },
);

Edit.propTypes = {
  data: PropTypes.objectOf(PropTypes.any).isRequired,
  index: PropTypes.number.isRequired,
  selected: PropTypes.bool.isRequired,
  block: PropTypes.string.isRequired,
  onSelectBlock: PropTypes.func.isRequired,
  properties: PropTypes.objectOf(PropTypes.any).isRequired,
};

export default withBlockExtensions(Edit);
