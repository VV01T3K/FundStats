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
import { NAME_COLUMN, type ResolvedView } from "./search.ts"
import { shortlist } from "./shortlist.ts"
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

	const rankId = view.transforms.rank === "period" ? view.period : view.transforms.rank
	const rank = selected.find((c) => c.id === rankId)

	if (rank) {
		const ranks = distribution(rows, rank).ranks
		const percentile: NumericColumn = {
			id: "rank",
			format: "number",
			header: l.rank + " · " + rank.header,
			description: l.help.rank,
			value: (row) => {
				const v = rank.value(row)
				return v === null ? null : 100 * ranks.get(v)!
			},
		}
		const bounds = view.transforms.filter.ranges?.rank
		if (bounds) rows = rows.filter((row) => inRange(percentile, row, bounds))
		visible.splice(view.output.order.indexOf("rank"), 0, percentile)
	}
	const result = shortlist(config, view, rows)
	const numeric = visible.filter((c) => c.format !== "text")
	const columns: Column[] = [
		{ id: NAME_COLUMN, accessorFn: (row) => row.name, sortFn: "alphanumeric" },
		...visible.map((c): Column => ({
			id: c.id,
			accessorFn: (row) => c.value(row) ?? undefined,
			sortUndefined: "last",
			sortDescFirst: c.format !== "text",
		})),
	]
	function highlight(c: NumericColumn, row: SnapshotRow) {
		return result.marks.get(row)?.get(c.id) ?? false
	}
	const table = useTable({ features, columns, data: result.rows, state: { sorting: [view.transforms.sort] } })
	return {
		...result,
		filteredCount: rows.length,
		visible,
		numeric,
		highlight,
		sorted: table.getRowModel().rows.map((row) => row.original),
	}
}
