import type { SnapshotRow } from "@fundstats/shared/api"

import { family, risk } from "./filters.ts"
import { roundedChange } from "./format.ts"
import { labels as l } from "./labels.ts"
import type { NumericColumn, TableConfig } from "./tables/types.ts"

function field(value: string | number | null) {
	if (typeof value === "number") return String(value)
	const text = value ?? ""
	const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text
	return '"' + safe.replaceAll('"', '""') + '"'
}

export function csv(config: TableConfig, columns: readonly NumericColumn[], rows: readonly SnapshotRow[]) {
	const headings = config.categories ? [l.name, l.category, l.family, l.risk, l.date] : [l.name, l.symbol]
	const measurements = columns.filter((c) => c.format !== "risk")
	const header = [
		...headings,
		l.currency,
		...measurements.map((c) => c.header + (c.format === "percent" ? " (%)" : "")),
	]
	const records = rows.map((row) => [
		row.name,
		...(config.categories ? [row.category, family(row), risk(row), row.asOf] : [row.symbol]),
		row.currency,
		...measurements.map((c) => {
			const value = c.value(row)
			return c.id === "mom" && value !== null ? roundedChange(value) : value
		}),
	])
	return [header, ...records].map((row) => row.map(field).join(",")).join("\r\n") + "\r\n"
}
