# FundStats Studio

Use one workspace for browsing and analysis. Simple opens with a short table. Pro opens the same data with every column, compact rows, history sparklines and a sort and filter menu on each column. Both modes use labelled slider stops and category chips. Customize opens an inspector alongside it, keeping the results in sight. A phone puts sources across the top and settings above the table. The chart and each added column answer a specific question. No row selection is needed.

## Structure

- Source order and the landing source come from one list. The desktop rail has space for saved views and a watchlist in the future.
- The title, collection time, export and Customize actions stay together. The main period is visible beside search and filters. A change to this period updates the main column, its rule and the returns distribution.
- A view is described by serializable source, filters, columns, order, highlight rules, percentile and chart settings. URL links restore the view against the latest data. CSV captures the current rows in order.
- For a future custom indicator, a Pipeline tab can occupy the same space as the table or chart. It would show sources, transformations and the output from left to right with a preview below. The inspector would edit the selected step. No pipeline controls appear in ordinary views.
- Keep export destinations together so Excel, copy, chart PNG and API links can join later. Keep UI labels separate from stable identifiers for a future Polish translation.

## Visual system

Use locally hosted DM Sans with tabular figures, a 15px table, 13px secondary text, 32px desktop titles and 24px phone titles. Keep names left aligned and signed changes right aligned. Use a white canvas and lavender rail, dark ink, purple active controls and semantic green and red for changes. Night mode reverses the surfaces and lifts text contrast. The colour scale uses purple intensity to convey relative position without implying that a higher value is better.

Use 8px control corners, 12px panel corners and a single border per surface. Give names room to wrap. Keep a fund’s identity readable while scrolling added columns. Explain terms at the point of use, with keyboard and touch access. Respect reduced motion.

## Navigation and discovery

The default navigation uses top tabs, familiar from the original application. On wider screens visitors can choose a sidebar. A first-party preferences cookie remembers the mode, layout, theme and dismissal of a single Customize hint. The hint disappears when Customize opens. Phones always use top tabs. Remember density, width and sparklines per mode, and column choices per source and mode. Shared links specify their own display settings.

## Data semantics

Rank and highlight rules use the group left after search and source filters. Highlight-only mode shows the union of matching cells without recalculating the ranks. The median, share of gains and histogram use the visible group’s known returns. Missing values do not count as zero. Mark a valuation only when it falls more than three weekdays behind the most common date across the entire source. Use the earlier date in a tie. Missing dates have a separate label.
