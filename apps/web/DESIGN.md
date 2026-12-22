# FundStats Studio

Simple answers two questions for someone checking the market. How did these funds or coins do over a period? Which moved most? The return period and a slider for gains and losses stay in sight above the results. A dismissible invitation opens Pro for people who want to build their own rules.

Pro lets people compose a sequence of live rules: filter, rank and highlight. Its starting example for funds keeps one-year returns of at least 10%, takes the top five by momentum and highlights moves above 5% for the chosen period. These are editable examples, not recommendations. Rules share one strip. Up to three sit side by side, with their sliders on one line. From the fourth on, each takes one line. A phone stacks them in execution order and keeps their values and counts visible.

## Structure

- Source order and the landing source come from one list. The default navigation uses top tabs. Wider screens can use a sidebar with space for named collections of views and a watchlist in the future.
- The title, collection time and export stay together. Customize opens from the last cell of the sticky table header and holds less frequent choices such as columns, order, row numbers and the returns chart.
- Rules live on the main screen. Their title line shows the count after each rule and holds one button to add another. A filter has two handles, and an end left on Any has no limit. A new filter starts without limits, so it hides nothing. Remove rules, or drag the handle to move one. The action and measure open menus. A slider shows only the value it will snap to, and the lock beside it opens an exact input. Each rule shows its effect on the rows it received.
- A view describes the source, initial filters, ordered steps, sort, output columns and chart. Share links restore the view against the latest data. CSV captures only the current results in order.
- A future Pipeline tab could show sources, transformations and the output with a preview below. The inspector would edit the selected step. Keep export destinations together for future formats and labels separate from stable identifiers for a Polish translation.

## Visual system

Use locally hosted DM Sans with tabular figures, a 15px table, 13px secondary text, 32px desktop titles and 24px phone titles. Keep names left aligned and signed changes right aligned. The default is dark, on true black so an OLED screen can switch those pixels off. Panels and controls carry a violet tint, never grey. Purple marks what is active and what filters, blue what ranks, amber what highlights, and semantic green and red show changes. Marked cells keep their signs. The light theme uses a white canvas, lavender controls and dark ink. A purple colour scale conveys relative position without implying that higher is better.

The theme is one three-way switch: light, dark and custom. A visitor who has not chosen gets dark. A change spreads as a circle from the button, unless the reader prefers reduced motion. Custom opens a panel with ready-made palettes from Omarchy, five colours to pick (background, text, accent, gains and losses) and an import for an Omarchy `colors.toml`. Every other shade is mixed from those five, and text moves towards black or white until it reaches a contrast of 4.5. A palette whose red and green are other hues keeps FundStats’ own colours for losses and gains.

Use 8px control corners and 12px panel corners. Give names room to wrap. When measurements exceed the available width, page through columns alongside the same instrument names. Keep the active sort visible. Paging never limits exports or changes the results. Explain terms at the point of use, with keyboard and touch access. Respect reduced motion. An icon that changes in place, such as the sort arrow or a lock, morphs into the next one through `MorphIcon`; other icons stay still. The preference cookies remember navigation, theme, custom colours, mode, the dismissed hint and whether header dragging is enabled. Local storage holds each provider’s Simple and Pro views. Path-scoped cookies let the server render the current provider’s settings on a direct visit. Configuration exports bundle those views and preferences in one versioned file.

## Table interactions

Keep one page scroll with sticky headers and Top, Bottom and Go back actions. A header label changes the sort direction. Every column has a bordered menu button. The sorted column’s is filled and shows the direction, a filtered one shows a funnel. Changing the sort leaves the menu open. Each applied filter has a removable chip above the table. Names shorten when a column is too narrow for them. Row numbers show places in the list, or places among all rows before filters.

Customize separates column visibility, order and options. Long lists scroll inside the panel so Done stays in view. A column that has to stay says why. Both the Order tab and optional header dragging move only unlocked columns. Insert newly selected columns at their default positions. Keep the name at the left as a reference on every page of columns.

## Data semantics

Search and source filters establish the group for percentile rank. Each rule acts on the previous step’s rows. A rank cutoff keeps an exact number of known values, using instrument ID to break ties. Rank highlights include ties. Highlight-only mode shows the union of matching cells without recalculating the ranks. The median, share of gains and returns chart use the visible group’s known returns.

When the last step that removes rows is a rank cutoff, show up to two more rows below a clear boundary. They stay outside totals and exports until the cutoff changes. Hide this preview in highlight-only mode.

Missing values do not count as zero. Mark a valuation only when it falls more than three weekdays behind the most common date across the entire source. Use the earlier date in a tie. Missing dates have a separate label.
