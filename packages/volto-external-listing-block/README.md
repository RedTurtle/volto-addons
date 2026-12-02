# Volto External Listing Block (@redturtle/volto-external-listing-block)

> **⚠️ Experimental (alpha).** The API, the configuration and the block data
> may change between releases without a deprecation period.

A Volto block, **External listing**, that works like the standard Listing block
but runs its query on **another Plone site**, chosen from a list of sites
defined in your project configuration.

- The editor builds the query with the usual querystring widget: indexes,
  operators and vocabularies in the block sidebar are the **local** ones.
- Only the query itself (`@querystring-search`) is executed on the remote site.
- Results are rendered by the standard Listing **variations** (default, summary,
  image gallery and any variation your project adds), so no templates need to be
  duplicated.
- The Listing block is not touched: it keeps querying the local site.

## Usage

Add the add-on to your project (`package.json` and `volto.config.js` /
`addons`) and define the remote sites **in your project's config**:

```js
// src/config.js
const applyConfig = (config) => {
  config.settings['@redturtle/volto-external-listing-block'] = {
    ...config.settings['@redturtle/volto-external-listing-block'],
    sites: [
      { id: 'site-a', title: 'Remote site A', url: 'https://a.example.org' },
      {
        id: 'site-b',
        title: 'Remote site B',
        url: 'https://b.example.org',
        // optional, default is `<url>/++api++`
        apiUrl: 'https://api.b.example.org',
      },
    ],
    // optional, timeout (ms) of the remote query. Default: 5000
    timeout: 5000,
  };
  return config;
};
```

| Key      | Description                                                                          |
| -------- | ------------------------------------------------------------------------------------ |
| `id`     | Required. Unique, only lowercase letters, digits, `-` and `_`. Stored in the block.  |
| `title`  | Label shown in the block sidebar (default: the `id`).                                |
| `url`    | Public URL of the remote site. The query goes to `<url>/++api++/@querystring-search`. |
| `apiUrl` | Overrides the base URL of the remote REST API.                                       |
| `method` | `'post'` (default) or `'get'`. With `'get'` the query is sent as `?query=<json>`, see "Remote site requirements". |

### Different urls per installation (production, staging, ...)

The sites can also be provided at **runtime** with the
`RAZZLE_EXTERNAL_LISTING_SITES` environment variable, a JSON array of sites.
Volto exposes every `RAZZLE_*` variable to the client at runtime, so the same
build can point to different remote sites depending on where it runs, with no
rebuild:

```shell
# staging
RAZZLE_EXTERNAL_LISTING_SITES='[{"id":"site-a","url":"https://a.staging.example.org"}]'
# production
RAZZLE_EXTERNAL_LISTING_SITES='[{"id":"site-a","url":"https://a.example.org"}]'
```

The env var is **merged by `id`** with `sites` from the config, and the env var
wins. So the theme can define `id` and `title` in the config and each
installation only supplies the urls (an entry in the config without `url` is
ignored until the env var provides it). An invalid value (malformed JSON, not
an array) is ignored and an error is logged.

The `id` is what is stored in the content: keep it identical in all
installations, only the url should change. If you read the variable yourself
in your project, use `runtimeConfig` from `@plone/volto/runtime_config`:
`process.env.RAZZLE_*` is replaced at build time.

The **External listing** block is hidden from the block chooser until at least
one site is configured. Do not change the `id` of a site that is already used
in content: blocks pointing to an unknown site render nothing and show a
warning in edit mode.

Load this add-on **after** the add-ons/themes that register Listing variations:
the block shares the Listing `variations` array.

## Remote site requirements

The requests are done **directly from the browser** (and from the Volto server
when rendering on the server), **anonymously**: no cookie nor token of the local
site is ever sent. The remote site must therefore:

- allow cross-origin requests from your frontend domain
  ([plone.rest CORS](https://plonerestapi.readthedocs.io/en/latest/cors.html),
  or `CORS_ALLOW_ORIGIN` in the Plone docker images) for `GET`, `POST`,
  `OPTIONS` and the `Accept` and `Content-Type` headers;
- expose the content as public (only what an anonymous user can see is listed).

By default the query is sent with a `POST` and a JSON body, which makes the
browser send a CORS **preflight** (`OPTIONS`): the remote must answer it with
`Access-Control-Allow-Methods` and `Access-Control-Allow-Headers`
(`Content-Type`). If the remote only sends `Access-Control-Allow-Origin` (for
example when CORS is added by a proxy), the preflight fails and the block shows
no results. Set `method: 'get'` on that site: a `GET` with only the `Accept`
header is a CORS "simple request", so no preflight is needed and
`Access-Control-Allow-Origin` is enough. The query travels in the URL, which is
fine for normal queries but limited by the maximum URL length.

## How it works

The block renders Volto's own `ListingBody` with a *marker path*
(`/@@external-listing--<site id>`) instead of the content path. A redux
middleware (registered through `config.settings.storeExtenders`, before Volto's
`api` middleware) intercepts the resulting `GET_QUERYSTRING_RESULTS` actions,
runs the query on the remote site and dispatches the usual
`GET_QUERYSTRING_RESULTS_SUCCESS`, so pagination, loading state, SSR
(`getAsyncData`) and the variations work as in the Listing block, without
shadowing any Volto component.

A remote failure (unreachable site, CORS, timeout, HTTP error) never breaks the
page: the block shows "no results" and, in edit mode, the error.

## Limitations

- Vocabularies and query criteria are the local ones: values chosen in the
  query (types, states, subjects, ...) must exist on the remote site too.
- Criteria that reference local content (UIDs, absolute paths picked with the
  object browser) make no sense on the remote site. Relative path criteria are
  resolved from the remote site root.
- Links in the results are absolute and point to the remote site; they open in
  a new tab. Images are served by the remote site.
- The "link more" fields follow `config.blocks.blocksConfig.listing.showLinkMore`.
- The block is not enabled inside the Grid block: add it to the grid's
  `blocksConfig` yourself if you need it there.
- Only the standard `@querystring-search` endpoint is used: `fullobjects`
  variations need the remote site to support it.

## Development

This add-on lives in the
[RedTurtle Add-ons monorepo](https://github.com/RedTurtle/volto-addons), see the
root README for the development setup.

```shell
make test
make lint
make i18n
```
