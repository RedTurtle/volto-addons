import { getExternalSite } from './sites';

/** Remote site chosen in the block, `undefined` if missing or no longer in config. */
export const getBlockSite = (data) =>
  data?.externalSite ? getExternalSite(data.externalSite) : undefined;

/**
 * Whether the block has at least one query criterion. Without one Volto's
 * `withQuerystringResults` would fall back to listing the *local* container
 * (`getContent`), which makes no sense for a remote listing.
 */
export const hasQuery = (data) => data?.querystring?.query?.length > 0;

/** Same id Volto's `withQuerystringResults` uses for the redux subrequest. */
export const getSubrequestId = ({ properties, block, id }) => {
  const blockId = id ?? block;
  return properties?.UID ? `${properties.UID}-${blockId}` : blockId;
};
