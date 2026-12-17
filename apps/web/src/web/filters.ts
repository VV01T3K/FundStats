import type { SnapshotRow } from "@fundstats/shared/api"

import { labels } from "./labels.ts"
import type { TableSearch } from "./search.ts"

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
	category: string | null,
	search: Pick<TableSearch, "q" | "floor" | "risk">,
) {
	const needle = normalize(search.q?.trim() ?? "")
	return rows.filter((row) => {
		if (category && category !== "all" && row.category !== category) return false
		if (category && search.risk && risk(row) !== search.risk) return false
		if (!category && search.floor && (marketCap(row) ?? 0) < search.floor) return false
		return !needle || normalize([row.name, row.symbol, family(row)].join(" ")).includes(needle)
	})
}

export const riskLabel = (name: string) =>
	Object.hasOwn(labels.riskLabels, name) ? labels.riskLabels[name as keyof typeof labels.riskLabels] : name
