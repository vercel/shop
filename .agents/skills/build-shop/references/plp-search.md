# Collection and Search Routes

## Reference implementation

- Docs: [PLP anatomy](https://vercel.shop/docs/anatomy/pages/plp), [route reference](https://vercel.shop/docs/reference/routes)
- Collection routes: `app/collections/page.tsx`, `app/collections/all/page.tsx`, `app/collections/[handle]/page.tsx`
- Search route: `app/search/page.tsx`
- Components: `components/collections/`, `components/product-card/product-card.tsx`
- Browse state and cache decisions: `lib/collections/{index,server,action,types}.ts`, `lib/search/server.ts`, `lib/product/server.ts`
- Operations and transforms: `lib/shopify/operations/collections/server.ts`, `lib/shopify/operations/products/server.ts`, `lib/shopify/transforms/collection/index.ts`, `lib/shopify/transforms/filters/index.ts`
- Public source fallback: [collection routes source](https://github.com/vercel/shop/tree/main/app/collections), [search route source](https://github.com/vercel/shop/blob/main/app/search/page.tsx), [template source](https://github.com/vercel/shop)

## Preserve the collection shell

Collection identity, title, and description render from the collection the `[handle]` route awaits inside its outer `Suspense`; `CollectionDetailSkeleton` is its fallback. Keep `searchParams` unawaited so the browse content streams. With no filter and no sort the results are the cached first page from `getCollectionResults` or `getAllProductsResults`; a filter or sort fetches live.

Do not move the collection header into the results boundary or give `getCollection` request-time inputs. The `[handle]` route wraps its params-dependent content in `Suspense` with `CollectionDetailSkeleton`, which reuses the browse toolbar and grid fallback; `/collections/all` resolves its virtual collection in the shell. `generateStaticParams` builds one collection, as the product page builds one product; the rest render on first request.

Search is different: its query and results are request inputs. Keep its heading in the shell and stream results, facets, and counts behind their own boundaries.

## One browse store for collections and search

Collections and `/search` share the same Hydrogen collection store. `CollectionBrowseProvider` wraps `CollectionProvider` from `@shopify/hydrogen/react`; filters, sort, badges, and load-more all read from `useCollection()` and mutate through `useCollectionActions()`. Do not reintroduce a parallel `URLSearchParams`-driven path for search.

- URL vocabulary is Hydrogen's Liquid-compatible `filter.*` and `sort_by` (`price-descending`, `best-selling`). `resolveBrowseParams` in `lib/collections/index.ts` is the only place that turns a search string into Hydrogen's `ProductFilter[]` and `sort_by` value; routes (through `readBrowseState`) and the load-more server action call it. Selected state, badges, and facet pruning use Hydrogen's `isFilterInputActive`; there is no parallel `filter.*` record. Hydrogen folds the taxonomy metafield namespace into `key`, so the Shopify operations split it back out at the query boundary.
- Search mounts the store with `storeKey={\`search:${query}\`}` so a new term rebuilds state and drops stale filters. `q` and `collection` are not store-owned, so the reconciler preserves them across filter and sort changes.
- Search only sorts by relevance and price. Pass `SEARCH_SORT_EXCLUDE` to `CollectionsSortSelect`; no `sort_by` means `RELEVANCE`.
- Filter links and active-filter badges render real `href`s built with `serializeCollectionParams` and `getFilterRemovalUrl`, then `preventDefault` into the store action so no-JS navigation still works.
- Every browse route renders its results through the shared `Browse` component. Its `source` names the Storefront backend: collection products for `/collections/[handle]`, the search index for `/search` and `/collections/all`. Cursors are only valid for the backend that issued them.
- `InfiniteProductGrid` serializes the current store state into `search` on every load-more call. `loadMoreBrowseProductsAction` accepts `{ cursor, search, source }` rather than a frozen filter snapshot.
- Nav predictive search is separate from `/search`: handlers in `lib/search/request.ts`, UI in `components/nav/search-modal.tsx`; do not route it through the collection store.

## Results and controls

- Derive search state once and share its promise with results, facets, counts, and controls.
- Run result and facet queries concurrently when neither depends on the other.
- Use separate boundaries when toolbar, facets, and results can become useful independently.
- Keep the grid server-rendered. Isolate URL updates, pending state, drawers, and infinite-scroll observation in client leaves.
- Keep the current results visible and dimmed while the browse store's `status` is `loading`; avoid blanking the grid or the route.
- Keep skeleton cards dimensionally identical to real cards at every breakpoint.

## Images and pagination

- Keep product-card images on the shared `sizes` rule in `rendering-architecture.md`; do not tune `sizes` to the column count.
- Keep grid images lazy after the fifth card (`index < 5` is eager). A dense grid magnifies every eager-loading or prefetch decision.
- Bound the initial query and payload. Fetch later pages only when requested or near the viewport.
- Deduplicate appended products and stop observers when `hasNextPage` is false.

## Prefetch traffic

Product grids are high fanout. Cards link through the shared `Link` from `@/components/ui/link`, which keeps the App Shell prefetch for every visible card and upgrades a card to its static per-link prefetch only on intent. Do not set `prefetch={true}` on cards or swap in `next/link`. Compare navigation latency against request volume only when prefetch behavior is explicitly being investigated.
