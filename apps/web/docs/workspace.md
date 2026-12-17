# FundStats workspace direction

The first visit should make comparing mBank funds easy, with each crypto source one tap away. Preserve a clear migration path from the original application to the Effect-based v2. Keep navigation easy to reorder as usage becomes better understood.

Start simple. Let users reveal more columns, filters, comparisons and charts while keeping the same data and selection. Model a view as a serializable definition of its source, columns, filters, sort order and chart. Keep rendering and formatting separate from that definition.

## Future scope

Leave room for user-defined indexes, aggregates and indicators, custom charts, intelligently merged crypto sources, and MCP or API access for AI clients. These are future uses of the same view model. This redesign does not implement those capabilities or usage analytics.

## Studio

The initial scope includes configurable columns, a shared period, per-column highlighting, percentile ranks, a distribution chart, share links and CSV. Prioritize exploration within a dataset over row comparison. Leave Polish localization, watchlists, saved views and the custom indicator pipeline for future work.

## Data preparation

The long-term goal is approachable visual data preparation. Sources feed transformations that produce outputs. The current view describes a fixed sequence of group filters, ranking and highlight rules, optional filtering to matches and sorting. The outputs are a table, summary and optional distribution chart. All use the same period. A future graph can expose those operations and add other sources and transforms.
