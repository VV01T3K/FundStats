import type { SnapshotRow } from "@fundstats/shared/api"

import { isHighlighted, roundedChange } from "./format.ts"
import type { Rule } from "./search.ts"
import type { NumericColumn } from "./tables/types.ts"

export function distribution(rows: readonly SnapshotRow[], column: NumericColumn) {
	const values = rows
		.map(column.value)
		.filter((v) => v !== null)
		.sort((a, b) => a - b)
	const ranks = new Map<number, number>()
	for (const [index, value] of values.entries()) if (!ranks.has(value)) ranks.set(value, index / values.length)
	return { values, ranks }
}

export function evaluate(
	value: number | null,
	rule: Rule | undefined,
	stats: ReturnType<typeof distribution>,
	format: NumericColumn["format"],
) {
	if (value === null || !rule) return false
	const { values, ranks } = stats
	switch (rule.kind) {
		case "off":
			return false
		case "move":
			return isHighlighted(value, rule.value)
		case "above":
			return (format === "percent" ? roundedChange(value) : value) > rule.value
		case "top":
			return value >= values[Math.max(0, values.length - rule.value)]!
		case "bottom":
			return value <= values[Math.min(values.length, rule.value) - 1]!
		case "scale":
			return ranks.get(value) ?? 0
	}
}

export function summary(values: readonly number[]) {
	const n = values.length
	if (!n) return null
	const middle = Math.floor(n / 2)
	const median = n % 2 ? values[middle]! : (values[middle - 1]! + values[middle]!) / 2
	return { median, gained: values.filter((v) => roundedChange(v) > 0).length / n }
}

export function newestValuation(rows: readonly SnapshotRow[]) {
	return rows.reduce((date, row) => (row.asOf && row.asOf > date ? row.asOf : date), "")
}
