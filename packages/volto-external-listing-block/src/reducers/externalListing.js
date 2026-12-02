import { omit } from 'lodash';

const GET_QUERYSTRING_RESULTS_PENDING = 'GET_QUERYSTRING_RESULTS_PENDING';
const SET_EXTERNAL_LISTING_ERROR = 'SET_EXTERNAL_LISTING_ERROR';

const initialState = {
  // Last error message of each querystring-search subrequest on a remote site
  errors: {},
};

export default function externalListing(state = initialState, action = {}) {
  switch (action.type) {
    case SET_EXTERNAL_LISTING_ERROR:
      return action.subrequest
        ? {
            ...state,
            errors: { ...state.errors, [action.subrequest]: action.error },
          }
        : state;
    case GET_QUERYSTRING_RESULTS_PENDING:
      // A new request on a subrequest clears its previous error
      return action.subrequest && state.errors[action.subrequest]
        ? { ...state, errors: omit(state.errors, action.subrequest) }
        : state;
    default:
      return state;
  }
}
