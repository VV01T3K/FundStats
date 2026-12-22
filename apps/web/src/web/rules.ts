import type { SnapshotRow } from "@fundstats/shared/api"

import { distribution, evaluate } from "./analysis.ts"
import { roundedChange } from "./format.ts"
import { isCount, type ResolvedView } from "./search.ts"
import { isSigned, type TableConfig } from "./tables/types.ts"

export function applyRules(config: TableConfig, view: ResolvedView, input: SnapshotRow[]) {
	const marks = new Map<SnapshotRow, Map<string, number | true>>()
	let rows = input
	let outside: SnapshotRow[] = []
	let boundary = -1
	const occurrences = new Map<string, number>()
	const stages = view.transforms.steps.map((step, index) => {
		const column = config.columns.find((c) => c.id === step.column)!
		const signed = isSigned(column)
		const before = rows.length
		const stats = distribution(rows, column)
		let count = 0
		const { kind, value } = step
		if (kind === "min" || kind === "max") {
			rows = rows.filter((row) => {
				const raw = column.value(row)
				if (raw === null) return false
				const n = signed ? roundedChange(raw) : raw
				return kind === "min" ? n >= value : n <= value
			})
			count = rows.length
			boundary = -1
			outside = []
		} else if (kind === "first" || kind === "last") {
			const dir = kind === "first" ? -1 : 1
			const ranked = rows
				.filter((r) => column.value(r) !== null)
				.sort((a, b) => dir * (column.value(a)! - column.value(b)!) || a.instrumentId - b.instrumentId)
			rows = ranked.slice(0, value)
			outside = ranked.slice(value, value + 2)
			boundary = index
			count = rows.length
		} else {
			for (const row of rows) {
				const match = evaluate(column.value(row), { kind, value }, stats, column.format)
				if (match === false) continue
				const highlights = marks.get(row) ?? new Map<string, number | true>()
				if (highlights.get(column.id) !== true) highlights.set(column.id, match)
				marks.set(row, highlights)
				count++
			}
		}
		const key = step.column + "-" + step.kind
		const occurrence = occurrences.get(key) ?? 0
		occurrences.set(key, occurrence + 1)
		return {
			id: key + "-" + occurrence,
			step,
			column,
			before,
			count,
			values: signed ? stats.values.map(roundedChange) : stats.values,
		}
	})
	const only = view.transforms.only
	return {
		stages,
		rows: only ? rows.filter((row) => marks.has(row)) : rows,
		marks,
		boundary,
		outside: only ? [] : outside,
	}
}

export type Stage = ReturnType<typeof applyRules>["stages"][number]

export function histogram(stage: Stage, stops: readonly number[]) {
	const { step, values } = stage
	const count = (stops.length - 1) * 5
	const bins = Array.from({ length: count }, (_, bin) => ({ bin, total: 0, matched: 0 }))
	const ranks = isCount(step.kind)
	const descending = step.kind === "first" || step.kind === "top"
	for (const [i, n] of values.entries()) {
		const v = ranks ? (descending ? values.length - i : i + 1) : step.kind === "move" ? Math.abs(n) : n
		const upper = stops.findIndex((x) => x > v)
		const bucket =
			upper === -1
				? count - 1
				: upper === 0
					? 0
					: Math.floor(5 * (upper - 1 + (v - stops[upper - 1]!) / (stops[upper]! - stops[upper - 1]!)))
		const bin = bins[bucket]!
		bin.total++
		// Rank highlights include ties. The stage count already reflects that choice.
		const matched = ranks
			? v <= stage.count
			: step.kind === "max"
				? i < stage.count
				: step.kind === "move"
					? step.value > 0 && v >= step.value
					: i >= values.length - stage.count
		if (matched) bin.matched++
	}
	return bins
}
