import type { SourceId } from "@fundstats/shared/sources"

import { labels } from "./labels.ts"
import { arrange, type Locks } from "./order.ts"
import { fields, isSigned, type TableConfig } from "./tables/types.ts"

export type Rule = { kind: keyof typeof labels.rules; value: number }
export type Bounds = { min?: number; max?: number }
export type Step =
	| { column: string; kind: Rule["kind"] | "first" | "last"; value: number }
	/** A filter. A missing end has no limit. */
	| ({ column: string; kind: "range" } & Bounds)
export const isRank = (kind: Step["kind"]) => kind === "first" || kind === "last"
export const isCount = (kind: Step["kind"]) => isRank(kind) || kind === "top" || kind === "bottom"
export function canHighlight(step: Step) {
	return (
		!isRank(step.kind) && step.kind !== "range" && step.kind !== "off" && !(step.kind === "move" && step.value === 0)
	)
}

export type Selection = string | string[]
export function selected(value: Selection | null | undefined): string[] {
	return !value || value === "all" ? [] : Array.isArray(value) ? value : [value]
}
export interface TableSearch {
	order?: string | undefined
	locks?: Locks | undefined
	ranges?: Record<string, Bounds> | undefined
	date?: string | undefined
	mode?: "simple" | "pro" | undefined
	family?: Selection | undefined
	q?: string | undefined
	risk?: Selection | undefined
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
	/** What the row numbers count. Without it, places in the list as shown. */
	numbers?: "overall" | "off" | undefined
}

const text = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length <= 128 ? v : undefined)

function parseBounds({ min, max }: Record<string, unknown>): Bounds {
	return {
		...(typeof min === "number" && Number.isFinite(min) && { min }),
		...(typeof max === "number" && Number.isFinite(max) && { max }),
	}
}

function parseStep(raw: unknown): Step[] {
	if (!raw || typeof raw !== "object") return []
	const { column, kind, value, ...rest } = raw as Record<string, unknown>
	if (!text(column) || typeof column !== "string" || typeof kind !== "string") return []
	if (kind === "range") return [{ column, kind, ...parseBounds(rest) }]
	// Views saved before a filter had two ends hold one of them as its kind.
	if (kind === "min" || kind === "max") return [{ column, kind: "range", ...parseBounds({ [kind]: value }) }]
	if (typeof value !== "number" || !Number.isFinite(value)) return []
	if (!["first", "last"].includes(kind) && !Object.hasOwn(labels.rules, kind)) return []
	const action = kind as Rule["kind"] | "first" | "last"
	if (isCount(action) && (!Number.isSafeInteger(value) || value < 1)) return []
	if (action === "move" && value < 0) return []
	return [{ column, kind: action, value }]
}

export function validateTableSearch(raw: Record<string, unknown>): TableSearch {
	const out: TableSearch = {}
	for (const key of ["q", "sort", "period", "columns", "rank", "order"] as const) {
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
	if (typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) out.date = raw.date
	if (raw.locks && typeof raw.locks === "object" && !Array.isArray(raw.locks)) {
		const entries = Object.entries(raw.locks).filter(([, n]) => Number.isSafeInteger(n) && n >= 0 && n < 100)
		if (entries.length) out.locks = Object.fromEntries(entries)
	}
	if (raw.ranges && typeof raw.ranges === "object" && !Array.isArray(raw.ranges)) {
		const entries = Object.entries(raw.ranges).flatMap(([id, range]) => {
			if (!range || typeof range !== "object") return []
			const bounds = parseBounds(range as Record<string, unknown>)
			return bounds.min !== undefined || bounds.max !== undefined ? [[id, bounds] as const] : []
		})
		if (entries.length) out.ranges = Object.fromEntries(entries)
	}
	if (raw.mode === "simple" || raw.mode === "pro") out.mode = raw.mode

	if (typeof raw.q === "number") out.q = String(raw.q)
	if (raw.dir === "asc" || raw.dir === "desc") out.dir = raw.dir
	if (raw.only === true) out.only = true
	if (raw.chart === true) out.chart = true
	if (raw.numbers === "overall" || raw.numbers === "off") out.numbers = raw.numbers
	const threshold = typeof raw.threshold === "number" ? raw.threshold : Number(text(raw.threshold))
	if (threshold >= 0 && Number.isFinite(threshold)) out.threshold = threshold
	if (Array.isArray(raw.steps)) out.steps = raw.steps.flatMap(parseStep)
	return out
}

export const NAME_COLUMN = "name"
export interface ResolvedView {
	source: SourceId
	pro: boolean
	period: string
	transforms: {
		filter: Pick<TableSearch, "q" | "risk" | "family" | "date" | "ranges"> & {
			category: Selection | null
		}
		rank: string | null
		steps: Step[]
		only: boolean
		sort: { id: string; desc: boolean }
	}
	output: { columns: string[]; chart: boolean; numbers: "list" | "overall" | "off"; order: string[]; locks: Locks }
}

/** Simple has one period behind the main column, sort, rank and highlight. In Pro it only picks what the summary shows. */
export function periodChange(view: ResolvedView, id: string): TableSearch {
	const { sort, rank, steps } = view.transforms
	const kept = { sort: sort.id, dir: sort.desc ? ("desc" as const) : ("asc" as const) }
	if (view.pro) return { period: id, columns: view.output.columns.join(","), steps, rank: rank ?? undefined, ...kept }
	const follow = (column: string) => (column === view.period ? id : column)
	return { period: id, rank: rank ? follow(rank) : undefined, ...kept, sort: follow(sort.id) }
}

function defaultSteps(config: TableConfig, { threshold = config.defaultThreshold }: TableSearch): Step[] {
	const above: Step = { kind: "above", column: "period", value: threshold }
	return config.categories
		? [{ kind: "range", column: "1y", min: 10 }, { kind: "first", column: "mom", value: 5 }, above]
		: [{ kind: "range", column: "cap", min: 1e8 }, { kind: "first", column: "period", value: 5 }, above]
}

/** Pro views saved before its numbers were filtered with cards alone hold column ranges. They filtered first. */
export function rangesToCards(config: TableConfig, search: TableSearch): TableSearch {
	const all = Object.entries(search.ranges ?? {})
	const cards = all.filter(([id]) => config.columns.some((c) => c.id === id))
	if (search.mode !== "pro" || !cards.length) return search
	const { ranges: _, ...rest } = search
	const kept = all.filter(([id]) => id === "rank")
	return {
		...rest,
		...(kept.length > 0 && { ranges: Object.fromEntries(kept) }),
		steps: [
			...cards.map(([column, bounds]): Step => ({ column, kind: "range", ...bounds })),
			...(search.steps ?? defaultSteps(config, search)),
		],
	}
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
	const measure = (id: string) => (id === "period" ? period : id)
	const steps = (pro ? (search.steps ?? defaultSteps(config, search)) : [simple])
		.map((step) => ({ ...step, column: measure(step.column) }))
		.filter((step) => {
			const column = config.columns.find((c) => c.id === step.column)
			return column && (step.kind !== "move" || isSigned(column))
		})
	const cutoff = steps.findLast((step) => isRank(step.kind))
	const base = [period, ...(config.categories ? (pro ? ["3m", "1y", "risk"] : ["1y"]) : ["price", "cap"])]
	const extra = search.columns?.split(",") ?? base
	const chosen = extra.filter(valid)
	const required = steps.map((step) => step.column)
	// A table needs at least one number to sort by.
	const columns = [...new Set([...required, ...chosen])]
	if (!columns.some((id) => config.columns.some((c) => c.id === id))) columns.push(period)
	if (search.sort && valid(search.sort) && !search.columns && !columns.includes(search.sort)) columns.push(search.sort)
	const ranked = search.rank && measure(search.rank)
	const rank = ranked && columns.includes(ranked) && config.columns.some((c) => c.id === ranked) ? ranked : null
	const ranges = Object.fromEntries(
		Object.entries(search.ranges ?? {}).filter(
			([id]) => (id === "rank" && rank) || config.columns.some((c) => c.id === id),
		),
	)
	const displayed = rank ? [...columns, "rank"] : columns
	const locks = Object.fromEntries(Object.entries(search.locks ?? {}).filter(([id]) => displayed.includes(id)))
	const leading =
		cutoff?.column ??
		(columns.includes(period) ? period : columns.find((id) => config.columns.some((c) => c.id === id))!)
	const order = arrange(config, displayed, search.order?.split(",") ?? [], locks, pro ? "mom" : period)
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
				? { category, q: search.q, risk: search.risk, family: search.family, date: search.date, ranges }
				: { category, q: search.q, ranges },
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
		output: {
			columns: order.filter((id) => id !== "rank"),
			order,
			locks,
			chart: search.chart ?? false,
			numbers: search.numbers ?? "list",
		},
	}
}
