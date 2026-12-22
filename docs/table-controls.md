# Table controls and workspace: owner spec (round after checkpoint `ui-astra-checkpoint-1`)

Starting point: tag `ui-astra-checkpoint-1` (PR #32, a passable state with known issues).

## Column header: sort and filter

Reference: ResearchCruiseApp `frontend/src/integrations/tanstack/table/DesktopTableHeader.tsx`
and `TableActiveFilters.tsx`. Take the idea, not the exact behaviour.

- Clicking the column label (not the button) cycles sorting on that column.
- Next to the label sits one small button that opens a menu for that column:
  - sort items;
  - that column's own options and settings. Each column type has controls that fit it, for example:
    - a range or threshold for numbers;
    - values with counts for categories;
    - a date for dates.
  - Highlight and rank live in the Shortlist (Pro) or the slider (Simple), so each setting has one place.
- Button icons:
  - the sort arrow is on the left;
  - the filter icon is on the right of the arrow (the reverse of ResearchCruiseApp);
  - the button always shows, with a border, like the one in ResearchCruiseApp.
- Don't show a sort arrow on every column at once. Only the sorted column shows its arrow. Other columns show a quiet idle state.
- Every filter has one place:
  - the search box finds names, symbols and fund families;
  - the category tabs pick the category;
  - a column's own menu filters everything else.
- Chips show only the filters set from a column. The search box and the tabs already show their own state.
- Active filters are visible as removable chips ("Risk: High ×"), not as a "1 filter" count.

## Column order

- Columns have a default order. Adding a column puts it at its default position, not at the end.
- Few things should affect the order. Users can reorder by drag and drop.
- Users can lock column positions so they don't move.

## Layout

- Simple view: the table header stays visible (sticky) while scrolling.
- Pro view: one scroll area for the page, no nested scrollable regions.
- Customize panel: everything, including Done, fits without scrolling. Group it, or move rarely used settings elsewhere.
- The browser tab title does not change per provider. Never show provider names in it.

## Scroll navigation

- The buttons are a small vertical stack, pinned at the bottom right beside the table.
- Customize joins that stack once its own button has scrolled out of view, so it is always reachable and never shown twice.
- One click jumps to the top of the table, one click to the bottom.
- A "go back" action returns to where the user last was before a jump. Example:
  1. Jump to the bottom.
  2. Scroll to about 1/3.
  3. Jump to the top.
  4. Change settings.
  5. Go back → about 1/3.

## Export configuration

- Users can export their whole configuration (per-provider views, controls, columns, order, locks, mode, preferences) as a file, and import it back.
