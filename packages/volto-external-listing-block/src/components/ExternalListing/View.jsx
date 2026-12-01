import React from 'react';
import PropTypes from 'prop-types';
import cx from 'classnames';
import { withBlockExtensions } from '@plone/volto/helpers/Extensions';
import ListingBody from '@plone/volto/components/manage/Blocks/Listing/ListingBody';
import { buildMarkerPath } from '../../helpers/sites';
import { getBlockSite, hasQuery } from '../../helpers/block';

const View = (props) => {
  const { data, className, style } = props;
  const site = getBlockSite(data);

  // Nothing to show for visitors until the block is properly configured
  if (!site || !hasQuery(data)) return null;

  return (
    <div
      className={cx(
        'block listing external-listing',
        data.variation || 'default',
        className,
      )}
      style={style}
    >
      {/* The marker path makes the add-on middleware run the query on the
          remote site; `key` remounts the body when the site changes, because
          Volto's `withQuerystringResults` freezes the initial path. */}
      <ListingBody key={site.id} {...props} path={buildMarkerPath(site.id)} />
    </div>
  );
};

View.propTypes = {
  data: PropTypes.objectOf(PropTypes.any).isRequired,
  properties: PropTypes.objectOf(PropTypes.any).isRequired,
  block: PropTypes.string,
};

export default withBlockExtensions(View);
