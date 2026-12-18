import type { SourceId } from "@fundstats/shared/sources"

import { labels } from "./labels.ts"
import { fields, type TableConfig } from "./tables/types.ts"

export type Rule = { kind: keyof typeof labels.rules; value: number }
type Rules = Record<string, Rule>
export type Facet = "category" | "risk" | "family"
export type Selection = string | string[]
export function selected(value: Selection | null | undefined): string[] {
	return !value || value === "all" ? [] : Array.isArray(value) ? value : [value]
}
export interface TableSearch {
	mode?: "simple" | "pro" | undefined
	family?: Selection | undefined
	spark?: boolean | undefined
	compact?: boolean | undefined
	wide?: boolean | undefined
	q?: string | undefined
	risk?: Selection | undefined
	floor?: number | undefined
	sort?: string | undefined
	dir?: "asc" | "desc" | undefined
	category?: Selection | undefined
	period?: string | undefined
	threshold?: number | undefined
	columns?: string | undefined
	rules?: Rules | undefined
	rank?: string | undefined
	only?: boolean | undefined
	chart?: boolean | undefined
}

const text = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length <= 128 ? v : undefined)

function parseRules(raw: unknown) {
	const rules: Rules = {}
	if (raw && typeof raw === "object") {
		for (const [key, r] of Object.entries(raw)) {
			if (!/^[a-zA-Z0-9]{1,16}$/.test(key) || key === "constructor" || !r || typeof r !== "object") continue
			const { kind, value } = r
			if (typeof kind !== "string" || !Object.hasOwn(labels.rules, kind) || !Number.isFinite(value)) continue
			if ((kind === "top" || kind === "bottom") && (!Number.isSafeInteger(value) || value < 1)) continue
			rules[key] = { kind: kind as Rule["kind"], value }
		}
	}
	return rules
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
	for (const key of ["compact", "spark", "wide"] as const) if (typeof raw[key] === "boolean") out[key] = raw[key]
	if (typeof raw.q === "number") out.q = String(raw.q)
	if (raw.dir === "asc" || raw.dir === "desc") out.dir = raw.dir
	if (raw.only === true) out.only = true
	if (raw.chart === true) out.chart = true
	for (const key of ["threshold", "floor"] as const) {
		const v = typeof raw[key] === "number" ? raw[key] : Number(text(raw[key]))
		if (Number.isFinite(v) && (key === "floor" ? v > 0 : v >= 0 && v <= 10000)) out[key] = v
	}
	const rules = parseRules(raw.rules)
	if (Object.keys(rules).length) out.rules = rules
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
		rules: Rules
		only: boolean
		sort: { id: string; desc: boolean }
	}
	output: { columns: string[]; chart: boolean; spark: boolean; compact: boolean; wide: boolean }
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
	const defaults = pro ? fields(config).map((c) => c.id) : config.categories ? ["1y"] : ["price", "cap"]
	const extra =
		search.columns?.split(",") ?? (search.sort && valid(search.sort) ? [...defaults, search.sort] : defaults)
	const columns = [...new Set([period, ...extra.filter(valid)])]
	const rank =
		search.rank === "period" ||
		(search.rank && columns.includes(search.rank) && config.columns.some((c) => c.id === search.rank))
			? search.rank
			: null
	const sort =
		search.sort && (search.sort === NAME_COLUMN || columns.includes(search.sort) || (search.sort === "rank" && rank))
			? search.sort
			: period
	const rules: Rules = {
		period: {
			kind: search.threshold === 0 ? "off" : pro ? "above" : "move",
			value: search.threshold ?? config.defaultThreshold,
		},
	}
	for (const [id, rule] of Object.entries(search.rules ?? {})) {
		if (id === "period" || (columns.includes(id) && id !== period && config.columns.some((c) => c.id === id)))
			rules[id] = rule
	}
	return {
		source: config.source,
		pro,
		period,
		transforms: {
			filter: config.categories
				? { category, q: search.q, risk: search.risk, family: search.family }
				: { category, q: search.q, floor: search.floor },
			rank,
			rules,
			only: search.only ?? false,
			sort: { id: sort, desc: search.dir ? search.dir === "desc" : sort !== NAME_COLUMN },
		},
		output: {
			columns,
			chart: search.chart ?? false,
			spark: search.spark ?? pro,
			compact: search.compact ?? pro,
			wide: search.wide ?? pro,
		},
	}
}
