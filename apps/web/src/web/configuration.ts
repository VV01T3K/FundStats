import { isSourceId, SOURCE_IDS, type SourceId } from "@fundstats/shared/sources"
import * as Equal from "effect/Equal"

import { rangesToCards, validateTableSearch, type TableSearch } from "./search.ts"
import { sourceOrder } from "./sources.ts"
import { getTable } from "./tables/index.ts"
import { fields, isSigned } from "./tables/types.ts"
import { readTheme, type Theme } from "./theme.ts"

type Mode = NonNullable<TableSearch["mode"]>
export type Views = Partial<Record<`${Mode}.${SourceId}`, TableSearch>>
export interface Configuration {
	version: 1
	source: SourceId
	mode: Mode
	/** Older files have no `tabs`, `custom` or `theme`. */
	preferences: {
		dark: boolean
		sidebar: boolean
		learned: boolean
		pro: boolean
		drag: boolean
		tabs?: string[]
		custom?: boolean
		theme?: Theme
	}
	views: Views
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value)
}

function normalize(source: SourceId, mode: Mode, raw: Record<string, unknown>) {
	const search = validateTableSearch({ ...raw, mode })
	const config = getTable(source)
	const ids = new Set(fields(config).map((c) => c.id))
	const measures = new Map(config.columns.map((c) => [c.id, c]))
	if (search.period && measures.get(search.period)?.format !== "percent") delete search.period
	if (search.rank && search.rank !== "period" && !measures.has(search.rank)) delete search.rank
	if (search.sort && search.sort !== "name" && search.sort !== "rank" && !ids.has(search.sort)) {
		delete search.sort
		delete search.dir
	}
	for (const field of ["columns", "order"] as const) {
		const value = search[field]
		if (!value) continue
		const valid = value.split(",").filter((id) => ids.has(id) || (field === "order" && id === "rank"))
		if (valid.length) search[field] = [...new Set(valid)].join(",")
		else delete search[field]
	}
	for (const field of ["locks", "ranges"] as const) {
		const value = search[field]
		if (!value) continue
		for (const id of Object.keys(value)) {
			if (id !== "rank" && !(field === "locks" ? ids : measures).has(id)) delete value[id]
		}
		if (!Object.keys(value).length) delete search[field]
	}
	if (search.steps)
		search.steps = search.steps.filter((step) => {
			if (step.column === "period") return true
			const column = measures.get(step.column)
			return column && (step.kind !== "move" || isSigned(column))
		})
	return rangesToCards(config, search)
}

export function withView(views: Views, source: SourceId, mode: Mode, search: TableSearch): Views {
	return { ...views, [`${mode}.${source}`]: normalize(source, mode, { ...search }) }
}

export function hasViewSettings(query: TableSearch) {
	return Object.keys(query).some((key) => key !== "mode")
}

export function viewSession(views: Views, source: SourceId, mode: Mode, query: TableSearch) {
	const saved = views[`${mode}.${source}`] ?? { mode }
	const shared = hasViewSettings(query)
	const search = shared ? rangesToCards(getTable(source), { ...query, mode }) : saved
	function edit(next: TableSearch): { views: Views } | { query: TableSearch } {
		if (!shared) return { views: withView(views, source, mode, next) }
		const draft = normalize(source, mode, { ...next })
		// A mode alone opens the saved view, so a reset draft needs an explicit default.
		if (!hasViewSettings(draft)) draft.period = getTable(source).defaultSort
		return { query: draft }
	}
	return { shared, search, saved, edit, keep: () => withView(views, source, mode, search) }
}

export function readViews(value: unknown): Views {
	const views: Views = {}
	if (!record(value)) return views
	for (const source of SOURCE_IDS) {
		for (const mode of ["simple", "pro"] as const) {
			const key = `${mode}.${source}` as const
			const raw = value[key]
			if (record(raw) && raw.mode === mode) views[key] = normalize(source, mode, raw)
		}
	}
	return views
}

export function parseViews(text: string): Views {
	let raw: unknown
	try {
		raw = JSON.parse(text)
	} catch {
		return {}
	}
	return readViews(raw)
}

export function readConfiguration(raw: unknown): { config: Configuration; dropped: boolean } | undefined {
	if (!record(raw) || raw.version !== 1 || typeof raw.source !== "string") return
	const { mode, preferences } = raw
	if ((mode !== "simple" && mode !== "pro") || !record(preferences)) return
	const { dark, sidebar, learned, pro, drag, tabs, custom } = preferences
	const theme = readTheme(preferences.theme)
	if (
		typeof dark !== "boolean" ||
		typeof sidebar !== "boolean" ||
		typeof learned !== "boolean" ||
		typeof pro !== "boolean" ||
		typeof drag !== "boolean" ||
		!(custom === undefined || typeof custom === "boolean") ||
		((custom || preferences.theme !== undefined) && !theme) ||
		!(tabs === undefined || (Array.isArray(tabs) && tabs.every((tab) => typeof tab === "string")))
	)
		return
	if (!record(raw.views) || !Object.hasOwn(raw.views, `${mode}.${raw.source}`)) return
	for (const [key, view] of Object.entries(raw.views)) {
		const keyMode = /^(simple|pro)\../.exec(key)?.[1]
		if (!keyMode || !record(view) || view.mode !== keyMode) return
	}
	// A retired source leaves old views behind; those are skipped like retired columns.
	const views = readViews(raw.views)
	const known = tabs?.filter((tab: string) => isSourceId(tab.replace(/^-/, "")))
	const source = isSourceId(raw.source) ? raw.source : sourceOrder[0]!
	return {
		config: {
			version: 1,
			source,
			mode,
			preferences: {
				dark,
				sidebar,
				learned,
				pro,
				drag,
				...(known && { tabs: known }),
				...(custom !== undefined && { custom }),
				...(theme && { theme }),
			},
			views,
		},
		dropped: !Equal.equals(raw.views, views) || known?.length !== tabs?.length,
	}
}
