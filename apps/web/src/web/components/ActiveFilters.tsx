import { X } from "lucide-react"

import { riskLabel } from "../filters.ts"
import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { selected, type TableSearch } from "../search.ts"
import type { Controls } from "./Controls.tsx"

export function activeFilters({ view, config }: Controls) {
	const filter = view.transforms.filter
	const items: { id: string; name: string; value: string; clear: TableSearch }[] = []
	for (const id of ["risk", "family", "category"] as const) {
		const values = selected(filter[id])
		for (const key of values) {
			const value =
				id === "category"
					? (config.categories?.find((c) => c.value === key)?.label ?? key)
					: id === "risk"
						? riskLabel(key)
						: key
			items.push({ id, name: l[id], value, clear: { [id]: values.filter((v) => v !== key) } })
		}
	}
	if (filter.q)
		items.push({ id: "name", name: config.categories ? l.fund : l.coin, value: filter.q, clear: { q: undefined } })
	if (filter.date) items.push({ id: "asOf", name: l.date, value: filter.date, clear: { date: undefined } })
	if (filter.symbol) items.push({ id: "ticker", name: l.symbol, value: filter.symbol, clear: { symbol: undefined } })
	if (filter.floor)
		items.push({ id: "cap", name: l.cap, value: "≥ " + formatCap(filter.floor), clear: { floor: undefined } })
	for (const [id, { min, max }] of Object.entries(filter.ranges ?? {})) {
		const c = config.columns.find((field) => field.id === id)
		const unit = c?.format === "percent" || id === "rank" ? "%" : ""
		const value = min === undefined ? "≤ " + max : max === undefined ? "≥ " + min : min + " – " + max
		const ranges = { ...filter.ranges }
		delete ranges[id]
		items.push({ id, name: c?.header ?? l.rank, value: value + unit, clear: { ranges } })
	}
	return items
}

export function ActiveFilters({
	total,
	clearFilters,
	...props
}: Controls & { total: number; clearFilters: () => void }) {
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
			<span role="status">
				{total} {l.of} {props.rows.length} {l.results}
			</span>
			{items.length > 1 && (
				<button type="button" className="link" onClick={clearFilters}>
					{l.clear}
				</button>
			)}
		</div>
	)
}
