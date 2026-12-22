# FundStats workspace direction

The first visit should make comparing mBank funds easy, with each crypto source one tap away. Preserve a clear migration path from the original application to the Effect-based v2. Keep navigation easy to reorder as usage becomes better understood.

Start simple. Let users reveal more columns, filters, comparisons and charts while keeping the same data and selection. Model a view as a serializable definition of its source, columns, filters, sort order and chart. Keep rendering and formatting separate from that definition.

## Future scope

Leave room for user-defined indexes, aggregates and indicators, custom charts, intelligently merged crypto sources, and MCP or API access for AI clients. These are future uses of the same view model. This redesign does not implement those capabilities or usage analytics.

## Studio

The initial scope includes configurable columns, a return period, per-column highlighting, percentile ranks, a distribution chart, share links and CSV. Prioritize exploration within a dataset over row comparison. The browser saves the latest Simple and Pro view for each provider. Configuration files include these views, controls, column positions, locks, tabs and preferences. Readers choose which provider tabs show and in what order; the first visible one is the home page. Named collections of views, Polish localization, watchlists and the custom indicator pipeline remain future work.

The full workspace lives in local storage. Each provider also receives its own two view cookies so a direct visit can render the saved table on the server. If a view exceeds the cookie budget, the browser loads it from local storage before showing the table. Opening a link with view settings starts a temporary view. Edits stay in the URL, including after a reload or a trip to a detail page. **Keep this view** replaces the saved view for that provider and mode. **Back to mine** discards the temporary settings. Configuration exports preserve the saved workspace. Share links and CSV exports use the visible view.

## Screenshots

The examples use local data.

| Feature      | Desktop                                    | Phone                                           |
| ------------ | ------------------------------------------ | ----------------------------------------------- |
| Simple       | [Funds](screenshots/funds.png)             | [Funds](screenshots/fundphone.png)              |
| Pro          | [Shortlist](screenshots/pro.png)           | [Shortlist](screenshots/phone-pro.png)          |
| Column menu  | [Sort and range](screenshots/column.png)   | [Sort and range](screenshots/column-mobile.png) |
| Column order | [Position locks](screenshots/settings.png) | [Position locks](screenshots/order-mobile.png)  |

Other examples show [adding a control](screenshots/menu.png), [drag preferences](screenshots/options.png), [the sidebar](screenshots/sidebar.png), [price history](screenshots/night.png) and [crypto](screenshots/crypto.png).

## Data preparation

The long-term goal is approachable visual data preparation. Sources feed transformations that produce outputs. The current view describes a fixed sequence of group filters, ranking and highlight rules, optional filtering to matches and sorting. The outputs are a table, summary and optional distribution chart. In Simple, one return period sets the main column, its highlight and the summary. In Pro, every control names its own column, and the summary's period changes only the summary and the chart. A future graph can expose those operations and add other sources and transforms.
