import getListingBlockAsyncData from '@plone/volto/components/manage/Blocks/Listing/getAsyncData';
import { buildMarkerPath } from '../../helpers/sites';
import { getBlockSite, hasQuery } from '../../helpers/block';

/**
 * SSR prefetch: delegate to Volto's listing `getAsyncData` with the marker
 * path, so the add-on middleware runs the query on the remote site and the
 * server-rendered HTML already contains the results.
 */
export default function getExternalListingAsyncData(props) {
  const site = getBlockSite(props.data);

  if (!site || !hasQuery(props.data)) {
    // `fetchContent` requires a non-empty list of promises
    return [Promise.resolve(null)];
  }

  return getListingBlockAsyncData({
    ...props,
    path: buildMarkerPath(site.id),
  });
}
