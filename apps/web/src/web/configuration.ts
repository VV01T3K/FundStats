import { isSourceId, SOURCE_IDS, type SourceId } from "@fundstats/shared/sources"
import * as Equal from "effect/Equal"

import { validateTableSearch, type TableSearch } from "./search.ts"
import { getTable } from "./tables/index.ts"
import { fields } from "./tables/types.ts"

type Mode = NonNullable<TableSearch["mode"]>
export type Views = Partial<Record<`${Mode}.${SourceId}`, TableSearch>>
export interface Configuration {
	version: 1
	source: SourceId
	mode: Mode
	preferences: { dark: boolean; sidebar: boolean; learned: boolean; pro: boolean; drag: boolean }
	views: Views
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function readViews(value: unknown): Views | undefined {
	if (!record(value)) return
	const views: Views = {}
	for (const source of SOURCE_IDS) {
		const config = getTable(source)
		const ids = fields(config).map((c) => c.id)
		for (const mode of ["simple", "pro"] as const) {
			const key = `${mode}.${source}` as const
			if (!Object.hasOwn(value, key)) continue
			const raw = value[key]
			if (!record(raw)) return
			const search = validateTableSearch(raw)
			if (!Equal.equals(raw, search) || search.mode !== mode) return
			if (search.columns?.split(",").some((id) => !ids.includes(id))) return
			if (search.order?.split(",").some((id) => id !== "rank" && !ids.includes(id))) return
			if (Object.keys(search.locks ?? {}).some((id) => id !== "rank" && !ids.includes(id))) return
			if (Object.keys(search.ranges ?? {}).some((id) => id !== "rank" && !config.columns.some((c) => c.id === id)))
				return
			if (search.period && !config.columns.some((c) => c.format === "percent" && c.id === search.period)) return
			if (search.steps?.some((step) => step.column !== "period" && !config.columns.some((c) => c.id === step.column)))
				return
			views[key] = search
		}
	}
	return Object.keys(views).length === Object.keys(value).length ? views : undefined
}

export function readConfiguration(raw: unknown): Configuration | undefined {
	if (!record(raw) || raw.version !== 1 || typeof raw.source !== "string" || !isSourceId(raw.source)) return
	const { source, mode, preferences } = raw
	if ((mode !== "simple" && mode !== "pro") || !record(preferences)) return
	const { dark, sidebar, learned, pro, drag } = preferences
	if (
		typeof dark !== "boolean" ||
		typeof sidebar !== "boolean" ||
		typeof learned !== "boolean" ||
		typeof pro !== "boolean" ||
		typeof drag !== "boolean"
	)
		return
	const views = readViews(raw.views)
	if (!views?.[`${mode}.${source}`]) return
	return { version: 1, source, mode, preferences: { dark, sidebar, learned, pro, drag }, views }
}
