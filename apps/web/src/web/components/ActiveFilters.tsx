import { X } from "lucide-react"

import { riskLabel } from "../filters.ts"
import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { selected, type TableSearch } from "../search.ts"
import type { Controls } from "./Controls.tsx"

/** Filters set from a column. The category tabs and the search box show their own state. */
export function activeFilters({ view, config }: Pick<Controls, "view" | "config">) {
	const filter = view.transforms.filter
	const items: { id: string; name: string; value: string; clear: TableSearch }[] = []
	for (const id of ["risk", "family"] as const) {
		const values = selected(filter[id])
		for (const key of values)
			items.push({
				id,
				name: l[id],
				value: id === "risk" ? riskLabel(key) : key,
				clear: { [id]: values.filter((v) => v !== key) },
			})
	}
	if (filter.date) items.push({ id: "asOf", name: l.date, value: filter.date, clear: { date: undefined } })
	for (const [id, { min, max }] of Object.entries(filter.ranges ?? {})) {
		const c = config.columns.find((field) => field.id === id)
		const unit = c?.format === "percent" || id === "rank" ? "%" : ""
		const show = (n: number) => (c?.format === "cap" ? formatCap(n) : n + unit)
		const value =
			min === undefined ? "≤ " + show(max!) : max === undefined ? "≥ " + show(min) : show(min) + " – " + show(max)
		const ranges = { ...filter.ranges }
		delete ranges[id]
		items.push({ id, name: c?.header ?? l.rank, value, clear: { ranges } })
	}
	return items
}

export const clearColumnFilters: TableSearch = {
	risk: undefined,
	family: undefined,
	date: undefined,
	ranges: undefined,
}

export function ActiveFilters(props: Controls) {
	const items = activeFilters(props)
	if (!items.length) return null
	return (
		<div className="active-filters">
			{items.map(({ id, name, value, clear }) => (
				<button
					type="button"
					key={id + value}
					aria-label={l.removeFilter + " " + name + ": " + value}
					onClick={() => props.update(clear)}
				>
					{name}: {value}
					<X />
				</button>
			))}
			{items.length > 1 && (
				<button type="button" className="link" onClick={() => props.update(clearColumnFilters)}>
					{l.clearColumns}
				</button>
			)}
		</div>
	)
}
