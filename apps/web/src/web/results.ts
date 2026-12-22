import type { SnapshotRow } from "@fundstats/shared/api"
import {
	type ColumnDef,
	createSortedRowModel,
	rowSortingFeature,
	sortFn_alphanumeric,
	tableFeatures,
	useTable,
} from "@tanstack/react-table"

import { distribution } from "./analysis.ts"
import { filterRows, inRange } from "./filters.ts"
import { labels as l } from "./labels.ts"
import { applyRules } from "./rules.ts"
import { NAME_COLUMN, type ResolvedView } from "./search.ts"
import { fields, type NumericColumn, type TableConfig } from "./tables/types.ts"
const features = tableFeatures({
	rowSortingFeature,
	sortedRowModel: createSortedRowModel(),
	sortFns: { alphanumeric: sortFn_alphanumeric },
})
type Column = ColumnDef<typeof features, SnapshotRow>

export function useResults(config: TableConfig, view: ResolvedView, input: readonly SnapshotRow[]) {
	let rows = filterRows(input, view.transforms.filter.category, view.transforms.filter, config.columns)
	const all = fields(config)
	const visible = view.output.columns.map((id) => all.find((c) => c.id === id)!)
	const selected = visible.filter((c) => c.format !== "text")
	const rank = selected.find((c) => c.id === view.transforms.rank)

	if (rank) {
		const ranks = distribution(rows, rank).ranks
		const percentile: NumericColumn = {
			id: "rank",
			format: "number",
			header: l.rank + " · " + rank.header,
			description: l.help.rank,
			value: (row) => {
				const v = rank.value(row)
				const place = v === null ? undefined : ranks.get(v)
				return place === undefined ? null : 100 * place
			},
		}
		const bounds = view.transforms.filter.ranges?.rank
		if (bounds) rows = rows.filter((row) => inRange(percentile, row, bounds))
		visible.splice(view.output.order.indexOf("rank"), 0, percentile)
	}
	const result = applyRules(config, view, rows)
	const numeric = visible.filter((c) => c.format !== "text")
	const columns: Column[] = [
		{ id: NAME_COLUMN, accessorFn: (row) => row.name, sortFn: "alphanumeric" },
		...visible.map((c): Column => ({
			id: c.id,
			// Percentiles only exist among the filtered rows. The values behind them order every row the same way.
			accessorFn: (row) => (c.id === "rank" && rank ? rank : c).value(row) ?? undefined,
			sortUndefined: "last",
			sortDescFirst: c.format !== "text",
		})),
	]
	function highlight(c: NumericColumn, row: SnapshotRow) {
		return result.marks.get(row)?.get(c.id) ?? false
	}
	// Every row is sorted, not only those kept, so a row also knows its place in the full list.
	const table = useTable({ features, columns, data: input, state: { sorting: [view.transforms.sort] } })
	const overall = table.getRowModel().rows.map((row) => row.original)
	const kept = new Set(result.rows)
	return {
		...result,
		filteredCount: rows.length,
		visible,
		numeric,
		highlight,
		overall,
		sorted: overall.filter((row) => kept.has(row)),
	}
}
