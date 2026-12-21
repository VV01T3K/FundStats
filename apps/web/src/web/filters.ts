import type { SnapshotRow } from "@fundstats/shared/api"

import { roundedChange } from "./format.ts"
import { labels } from "./labels.ts"
import { selected, type Bounds, type Selection, type TableSearch } from "./search.ts"
import { isSigned, type NumericColumn } from "./tables/types.ts"

export function family(row: SnapshotRow) {
	return typeof row.metadata.umbrella === "string" ? row.metadata.umbrella : null
}

export function risk(row: SnapshotRow) {
	return typeof row.metadata.riskName === "string" ? row.metadata.riskName : null
}

export function marketCap(row: SnapshotRow) {
	return typeof row.metadata.marketCap === "number" ? row.metadata.marketCap : null
}

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ł", "l")

export function filterRows(
	rows: ReadonlyArray<SnapshotRow>,
	category: Selection | null,
	search: Pick<TableSearch, "q" | "floor" | "risk" | "family" | "date" | "symbol" | "ranges">,
	columns: readonly NumericColumn[] = [],
) {
	const terms = normalize(search.q?.trim() ?? "").split(/\s+/)
	const categories = selected(category),
		risks = selected(search.risk),
		families = selected(search.family)
	const ranges = columns.filter((c) => search.ranges?.[c.id])
	return rows.filter((row) => {
		if (search.date && row.asOf !== search.date) return false
		if (search.symbol && !normalize(row.symbol ?? "").includes(normalize(search.symbol))) return false
		if (!ranges.every((c) => inRange(c, row, search.ranges![c.id]!))) return false
		if (categories.length && !categories.includes(row.category ?? "")) return false
		if (risks.length && !risks.includes(risk(row) ?? "")) return false
		if (families.length && !families.includes(family(row) ?? "")) return false
		if (!category && search.floor && (marketCap(row) ?? 0) < search.floor) return false
		const haystack = normalize([row.name, row.symbol, family(row)].join(" "))
		return terms.every((term) => haystack.includes(term))
	})
}

export const riskLabel = (name: string) =>
	Object.hasOwn(labels.riskLabels, name) ? labels.riskLabels[name as keyof typeof labels.riskLabels] : name

export function inRange(c: NumericColumn, row: SnapshotRow, bounds: Bounds) {
	const raw = c.value(row)
	if (raw === null) return false
	const value = isSigned(c) || c.id === "rank" ? roundedChange(raw) : raw
	return (bounds.min === undefined || value >= bounds.min) && (bounds.max === undefined || value <= bounds.max)
}
