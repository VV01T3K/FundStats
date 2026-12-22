import type { SnapshotRow } from "@fundstats/shared/api"

import { distribution, evaluate } from "./analysis.ts"
import { roundedChange } from "./format.ts"
import { labels as l } from "./labels.ts"
import { type Bounds, isCount, type ResolvedView, type Step } from "./search.ts"
import { isSigned, type TableConfig } from "./tables/types.ts"

const within = (n: number, { min = -Infinity, max = Infinity }: Bounds) => n >= min && n <= max

export const groups = [
	{ label: l.filterStep, help: l.filterHelp, kinds: ["range"] },
	{ label: l.rankStep, help: l.rankHelp, kinds: ["first", "last"] },
	{ label: l.highlightStep, help: l.highlightHelp, kinds: ["above", "move", "top", "bottom", "scale"] },
] as const

/** A new step, with a value that suits its measure. A filter starts without limits, so adding one hides nothing. */
export function makeStep(config: TableConfig, kind: Step["kind"], column: string): Step {
	const { format } = config.columns.find((c) => c.id === column)!
	if (kind === "range") return { kind, column }
	const value = isCount(kind) ? 5 : format === "cap" ? 1e8 : format === "risk" ? 3 : config.defaultThreshold
	return { kind, column, value }
}

export function applyRules(config: TableConfig, view: ResolvedView, input: SnapshotRow[]) {
	const marks = new Map<SnapshotRow, Map<string, number | true>>()
	let rows = input
	let outside: SnapshotRow[] = []
	let boundary = undefined as { index: number; step: Extract<Step, { value: number }> } | undefined
	const stages = view.transforms.steps.map((step, index) => {
		const column = config.columns.find((c) => c.id === step.column)!
		const signed = isSigned(column)
		const before = rows.length
		const stats = distribution(rows, column)
		let count = 0
		if (step.kind === "range") {
			// Without a limit on either end nothing is asked of the value, so a missing one stays too.
			if (step.min !== undefined || step.max !== undefined) {
				rows = rows.filter((row) => {
					const n = column.value(row)
					return n !== null && within(signed ? roundedChange(n) : n, step)
				})
				boundary = undefined
				outside = []
			}
			count = rows.length
		} else if (step.kind === "first" || step.kind === "last") {
			const dir = step.kind === "first" ? -1 : 1
			const ranked = rows
				.filter((r) => column.value(r) !== null)
				.sort((a, b) => dir * (column.value(a)! - column.value(b)!) || a.instrumentId - b.instrumentId)
			rows = ranked.slice(0, step.value)
			outside = ranked.slice(step.value, step.value + 2)
			boundary = { index, step }
			count = rows.length
		} else {
			for (const row of rows) {
				const match = evaluate(column.value(row), { kind: step.kind, value: step.value }, stats, column.format)
				if (match === false) continue
				const highlights = marks.get(row) ?? new Map<string, number | true>()
				if (highlights.get(column.id) !== true) highlights.set(column.id, match)
				marks.set(row, highlights)
				count++
			}
		}
		return {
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

export function histogram(stage: Stage, points: readonly number[]) {
	const { step, values } = stage
	// An end without a limit reaches as far as the values do.
	const stops = points.map((n, i) =>
		n === -Infinity
			? Math.min(points[i + 1]!, values[0]!)
			: n === Infinity
				? Math.max(points[i - 1]!, values.at(-1)!)
				: n,
	)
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
			: step.kind === "range"
				? within(n, step)
				: step.kind === "move"
					? step.value > 0 && v >= step.value
					: i >= values.length - stage.count
		if (matched) bin.matched++
	}
	return bins
}
