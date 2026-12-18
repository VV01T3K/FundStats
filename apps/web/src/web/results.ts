import type { SnapshotRow } from "@fundstats/shared/api"
import {
	type ColumnDef,
	createSortedRowModel,
	rowSortingFeature,
	sortFn_alphanumeric,
	tableFeatures,
	useTable,
} from "@tanstack/react-table"

import { distribution, evaluate } from "./analysis.ts"
import { filterRows } from "./filters.ts"
import { labels as l } from "./labels.ts"
import { NAME_COLUMN, type ResolvedView } from "./search.ts"
import { fields, type NumericColumn, type TableConfig } from "./tables/types.ts"
const features = tableFeatures({
	rowSortingFeature,
	sortedRowModel: createSortedRowModel(),
	sortFns: { alphanumeric: sortFn_alphanumeric },
})
type Column = ColumnDef<typeof features, SnapshotRow>

export function useResults(config: TableConfig, view: ResolvedView, input: readonly SnapshotRow[]) {
	const rows = filterRows(input, view.transforms.filter.category, view.transforms.filter)
	const all = fields(config)
	const visible = view.output.columns.map((id) => all.find((c) => c.id === id)!)
	const selected = visible.filter((c) => c.format !== "text")
	const stats = new Map(selected.map((c) => [c.id, distribution(rows, c)]))
	const rankId = view.transforms.rank === "period" ? view.period : view.transforms.rank
	const rank = selected.find((c) => c.id === rankId)
	const numeric: NumericColumn[] = [...selected]
	if (rank) {
		const ranks = stats.get(rank.id)!.ranks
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
		numeric.push(percentile)
		visible.push(percentile)
	}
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
		const rule = view.transforms.rules[c.id === view.period ? "period" : c.id]
		return c.id === "rank"
			? false
			: evaluate(c.value(row), rule, stats.get(c.id)!, c.id === "mom" ? "percent" : c.format)
	}
	const shown = view.transforms.only ? rows.filter((row) => selected.some((c) => highlight(c, row) !== false)) : rows
	const table = useTable({ features, columns, data: shown, state: { sorting: [view.transforms.sort] } })
	return { visible, numeric, highlight, sorted: table.getRowModel().rows.map((row) => row.original) }
}
