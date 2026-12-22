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
  - Pro sets filters, ranks and highlights in cards, and Simple sets its highlight with the slider, so each setting has one place.
- Button icons:
  - the sort arrow is on the left;
  - the filter icon is on the right of the arrow (the reverse of ResearchCruiseApp);
  - the button always shows, with a border, like the one in ResearchCruiseApp;
  - the sorted column's button is filled in, a filtered one is tinted.
- Sorting or filtering from the menu leaves it open.
- Names shorten (1M, 3M, 1Y) when a column gets too narrow for them.
- Don't show a sort arrow on every column at once. Only the sorted column shows its arrow. Other columns show a quiet idle state.
- Every filter has one place:
  - the search box finds names, symbols and fund families;
  - the category tabs pick the category;
  - a column's own menu filters everything else.
- Chips show only the filters set from a column. The search box and the tabs already show their own state.
- Active filters are visible as removable chips ("Risk: High ×"), not as a "1 filter" count.

## Filter, rank and highlight (Pro)

- They have no group name: "Shortlist" and "Rules" were both rejected. Each card says what it is.
- There is no row of add buttons and no placeholder. A column's menu adds a card for that column.
- A filter is one slider with two handles. A handle on Any sets no limit. A new filter starts with both on Any, so it hides nothing.
- In Pro, a number is filtered only with a card. In Simple, its range is in the column's menu.
- Up to three cards sit side by side, with their sliders on one line. From the fourth on, each takes one line.
- The slider's thumb follows the pointer, but the value only ever shows a mark on the scale, the one it will snap to.
- A lock beside the value opens it to any exact number. Locking it again snaps to the nearest mark. Simple's slider works the same way.

## Libraries

Use popular, maintained libraries for interaction instead of writing it here: Radix (through shadcn/ui) for popovers, sliders and menus, dnd-kit for drag and drop, TanStack Table for the table, Lucide for icons.

## Column order

- Columns have a default order. Adding a column puts it at its default position, not at the end.
- Few things should affect the order. Users can reorder by drag and drop.
- Users can lock column positions so they don't move. A lock never keeps a column on screen.
- A column that cannot be hidden says why, in words. A greyed-out box with no reason is not enough.
- Row numbers show by default. They count places in the list as shown, or places among all rows before filters.

## Layout

- Simple view: the table header stays visible (sticky) while scrolling.
- Pro view: one scroll area for the page, no nested scrollable regions.
- Customize opens from the table header, so it is in reach wherever the header is. There is one button for it.
- Customize panel: the tabs and Done are always in view, and only a long list scrolls inside it. No paging.
- Nothing moves by itself: a changing number, a loading font or a slider in use never shifts what is around it.
- The browser tab title does not change per provider. Never show provider names in it.

## Scroll navigation

- The buttons are a small vertical stack, pinned at the bottom right beside the table.
- One click jumps to the top of the table, one click to the bottom.
- A "go back" action returns to where the user last was before a jump. Example:
  1. Jump to the bottom.
  2. Scroll to about 1/3.
  3. Jump to the top.
  4. Change settings.
  5. Go back → about 1/3.

## Export configuration

- Users can export their whole configuration (per-provider views, controls, columns, order, locks, mode, preferences) as a file, and import it back.
