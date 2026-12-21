# FundStats Studio

Simple answers two questions for someone checking the market. How did these funds or coins do over a period? Which moved most? The return period and a slider for gains and losses stay in sight above the results. A dismissible invitation opens Pro for people who want to build a shortlist.

Pro lets people compose a sequence of live controls. Its starting example for funds keeps one-year returns of at least 10%, takes the top five by momentum and highlights moves above 5% for the chosen period. These are editable examples, not recommendations. A phone stacks controls in execution order and keeps their values and counts visible.

## Structure

- Source order and the landing source come from one list. The default navigation uses top tabs. Wider screens can use a sidebar with space for named collections of views and a watchlist in the future.
- The title, collection time, export and Customize actions stay together. Customize holds less frequent choices such as columns, percentile rank and the returns chart.
- Pro controls live on the main screen. Add, remove, drag or use the handle menu to move one. The action and measure open menus. Sliders have labelled stops and the current value opens an exact input. Each control shows its effect on the rows it received.
- A view describes the source, initial filters, ordered steps, sort, output columns and chart. Share links restore the view against the latest data. CSV captures only the current results in order.
- A future Pipeline tab could show sources, transformations and the output with a preview below. The inspector would edit the selected step. Keep export destinations together for future formats and labels separate from stable identifiers for a Polish translation.

## Visual system

Use locally hosted DM Sans with tabular figures, a 15px table, 13px secondary text, 32px desktop titles and 24px phone titles. Keep names left aligned and signed changes right aligned. Use a white canvas and lavender controls, dark ink, purple active controls and semantic green and red for changes. Amber marks matching cells while preserving their signs. A purple colour scale conveys relative position without implying that higher is better. Night mode reverses the surfaces and lifts text contrast.

Use 8px control corners and 12px panel corners. Give names room to wrap. When measurements exceed the available width, page through columns alongside the same instrument names. Keep the active sort visible. Paging never limits exports or changes the shortlist. Explain terms at the point of use, with keyboard and touch access. Respect reduced motion. The preference cookie remembers navigation, theme, mode, the dismissed hint and whether header dragging is enabled. Local storage holds each provider’s Simple and Pro views. Path-scoped cookies let the server render the current provider’s settings on a direct visit. Configuration exports bundle those views and preferences in one versioned file.

## Table interactions

Keep one page scroll with sticky headers and Top, Bottom and Go back actions. A header label changes the sort direction. Only the sorted column has a caret. The adjacent menu shows an ellipsis on hover, focus and touch, or a funnel when filtered. Each applied filter has a removable chip above the controls.

Customize separates column visibility, order and options. Page longer lists so Done stays in reach. Both the Order tab and optional header dragging move only unlocked columns. Insert newly selected columns at their default positions. Keep the name at the left as a reference on every page of columns.

## Data semantics

Search and source filters establish the group for percentile rank. Each shortlist step acts on the previous step’s rows. A rank cutoff keeps an exact number of known values, using instrument ID to break ties. Rank highlights include ties. Highlight-only mode shows the union of matching cells without recalculating the ranks. The median, share of gains and returns chart use the visible group’s known returns.

When the last step that removes rows is a rank cutoff, show up to two more rows below a clear boundary. They stay outside totals and exports until the cutoff changes. Hide this preview in highlight-only mode.

Missing values do not count as zero. Mark a valuation only when it falls more than three weekdays behind the most common date across the entire source. Use the earlier date in a tie. Missing dates have a separate label.
