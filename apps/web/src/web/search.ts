import type { SourceId } from "@fundstats/shared/sources"

import { labels } from "./labels.ts"
import { fields, type TableConfig } from "./tables/types.ts"

export type Rule = { kind: keyof typeof labels.rules; value: number }
export type Step = { column: string; kind: Rule["kind"] | "min" | "max" | "first" | "last"; value: number }
export const isRank = (kind: Step["kind"]) => kind === "first" || kind === "last"
export const isFilter = (kind: Step["kind"]) => kind === "min" || kind === "max"
export const isCount = (kind: Step["kind"]) => isRank(kind) || kind === "top" || kind === "bottom"
export function target(step: Step, period: string) {
	return step.column === "period" ? period : step.column
}
export function canHighlight(step: Step) {
	return (
		!isRank(step.kind) && !isFilter(step.kind) && step.kind !== "off" && !(step.kind === "move" && step.value === 0)
	)
}

export type Facet = "category" | "risk" | "family"
export type Selection = string | string[]
export function selected(value: Selection | null | undefined): string[] {
	return !value || value === "all" ? [] : Array.isArray(value) ? value : [value]
}
export interface TableSearch {
	mode?: "simple" | "pro" | undefined
	family?: Selection | undefined
	q?: string | undefined
	risk?: Selection | undefined
	floor?: number | undefined
	sort?: string | undefined
	dir?: "asc" | "desc" | undefined
	category?: Selection | undefined
	period?: string | undefined
	threshold?: number | undefined
	columns?: string | undefined
	steps?: Step[] | undefined
	rank?: string | undefined
	only?: boolean | undefined
	chart?: boolean | undefined
}

const text = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length <= 128 ? v : undefined)

function parseStep(raw: unknown): Step[] {
	if (!raw || typeof raw !== "object") return []
	const { column, kind, value } = raw as Record<string, unknown>
	if (
		!text(column) ||
		typeof column !== "string" ||
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		typeof kind !== "string"
	)
		return []
	if (!["min", "max", "first", "last"].includes(kind) && !Object.hasOwn(labels.rules, kind)) return []
	const action = kind as Step["kind"]
	if (isCount(action) && (!Number.isSafeInteger(value) || value < 1)) return []
	if (action === "move" && value < 0) return []
	return [{ column, kind: action, value }]
}

export function validateTableSearch(raw: Record<string, unknown>): TableSearch {
	const out: TableSearch = {}
	for (const key of ["q", "sort", "period", "columns", "rank"] as const) {
		const v = text(raw[key])
		if (v) out[key] = v
	}
	for (const key of ["category", "risk", "family"] as const) {
		const v = raw[key]
		if (Array.isArray(v)) {
			const valid = v.filter((x): x is string => Boolean(text(x)))
			if (valid.length) out[key] = [...new Set(valid)]
		} else if (text(v)) out[key] = text(v)
	}
	if (raw.mode === "simple" || raw.mode === "pro") out.mode = raw.mode

	if (typeof raw.q === "number") out.q = String(raw.q)
	if (raw.dir === "asc" || raw.dir === "desc") out.dir = raw.dir
	if (raw.only === true) out.only = true
	if (raw.chart === true) out.chart = true
	for (const key of ["threshold", "floor"] as const) {
		const v = typeof raw[key] === "number" ? raw[key] : Number(text(raw[key]))
		if (Number.isFinite(v) && (key === "floor" ? v > 0 : v >= 0 && v <= 10000)) out[key] = v
	}
	if (Array.isArray(raw.steps)) out.steps = raw.steps.flatMap(parseStep)
	else if (raw.rules && typeof raw.rules === "object") {
		out.steps = Object.entries(raw.rules).flatMap(([column, r]) =>
			r && typeof r === "object" ? parseStep({ ...r, column }) : [],
		)
	}
	return out
}

export const NAME_COLUMN = "name"
export interface ResolvedView {
	source: SourceId
	pro: boolean
	period: string
	transforms: {
		filter: Pick<TableSearch, "q" | "risk" | "family" | "floor"> & { category: Selection | null }
		rank: string | null
		steps: Step[]
		only: boolean
		sort: { id: string; desc: boolean }
	}
	output: { columns: string[]; chart: boolean }
}

export function resolveView(config: TableConfig, search: TableSearch): ResolvedView {
	const pro = search.mode === "pro"
	const valid = (id: string) => fields(config).some((c) => c.id === id)
	const isPeriod = (id: string | undefined) => config.columns.some((c) => c.id === id && c.format === "percent")
	const period =
		search.period && isPeriod(search.period)
			? search.period
			: search.sort && isPeriod(search.sort)
				? search.sort
				: config.defaultSort
	const types = selected(search.category).filter((value) => config.categories?.some((c) => c.value === value))
	const category = config.categories ? (types.length > 1 ? types : (types[0] ?? "all")) : null
	const threshold = search.threshold ?? config.defaultThreshold
	const simple: Step = { kind: "move", column: "period", value: threshold }
	const defaults: Step[] = config.categories
		? [
				{ kind: "min", column: "1y", value: 10 },
				{ kind: "first", column: "mom", value: 5 },
				{ kind: "above", column: "period", value: threshold },
			]
		: [
				{ kind: "min", column: "cap", value: 1e8 },
				{ kind: "first", column: "period", value: 5 },
				{ kind: "above", column: "period", value: threshold },
			]
	const steps = pro
		? (search.steps ?? defaults).filter((step) => {
				const column = config.columns.find((c) => c.id === target(step, period))
				return column && (step.kind !== "move" || column.format === "percent" || column.id === "mom")
			})
		: [simple]
	const cutoff = steps.findLast((step) => isRank(step.kind))
	const leading = cutoff ? target(cutoff, period) : period
	const base = config.categories ? (pro ? ["3m", "1y", "risk"] : ["1y"]) : ["price", "cap"]
	const extra = search.columns?.split(",") ?? base
	const columns = [...new Set([leading, period, ...extra.filter(valid), ...steps.map((step) => target(step, period))])]
	if (search.sort && valid(search.sort) && !search.columns && !columns.includes(search.sort)) columns.push(search.sort)
	const rank =
		search.rank === "period" ||
		(search.rank && columns.includes(search.rank) && config.columns.some((c) => c.id === search.rank))
			? search.rank
			: null
	const sort =
		search.sort && (search.sort === NAME_COLUMN || columns.includes(search.sort) || (search.sort === "rank" && rank))
			? search.sort
			: leading
	return {
		source: config.source,
		pro,
		period,
		transforms: {
			filter: config.categories
				? { category, q: search.q, risk: search.risk, family: search.family }
				: { category, q: search.q, floor: search.floor },
			rank,
			steps,
			only: Boolean(search.only && steps.some(canHighlight)),
			sort: {
				id: sort,
				desc:
					search.sort === sort && search.dir
						? search.dir === "desc"
						: sort === leading
							? cutoff?.kind !== "last"
							: sort !== NAME_COLUMN,
			},
		},
		output: { columns, chart: search.chart ?? false },
	}
}
