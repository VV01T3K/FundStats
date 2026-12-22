import { assert, describe, it } from "@effect/vitest"
import type { CollectionRun, SnapshotRow } from "@fundstats/shared/api"
import { SOURCE_IDS } from "@fundstats/shared/sources"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"

import { isStale } from "#/server/api/handlers.ts"
import { distribution, evaluate, summary, valuationCutoff } from "#/web/analysis.ts"
import { activeFilters } from "#/web/components/ActiveFilters.tsx"
import {
	readConfiguration,
	readViews,
	parseViews,
	withView,
	viewSession,
	type Configuration,
} from "#/web/configuration.ts"
import { csv } from "#/web/csv.ts"
import { filterRows } from "#/web/filters.ts"
import { formatCap, formatPercent, isHighlighted, metricFormat } from "#/web/format.ts"
import { chartSeries, toPoints, coveredRanges, pickRange, rangeWindow, clip } from "#/web/history.ts"
import { moveColumn } from "#/web/order.ts"
import { applyRules, histogram } from "#/web/rules.ts"
import { periodChange, resolveView, type Step, type TableSearch, validateTableSearch } from "#/web/search.ts"
import { TABLES } from "#/web/tables/index.ts"
import { readTabs, writeTabs } from "#/web/tabs.ts"

const run = (status: CollectionRun["status"], startedAt: DateTime.Utc): CollectionRun => ({
	id: 1,
	status,
	trigger: "schedule",
	startedAt: DateTime.formatIso(startedAt),
	finishedAt: DateTime.formatIso(startedAt),
	instrumentCount: 1,
	rowsWritten: 1,
	error: null,
})

describe("staleness", () => {
	const at = DateTime.makeUnsafe("2026-11-16T12:00:00Z")
	const now = DateTime.toEpochMillis(at)
	const minutesAgo = (minutes: number) => DateTime.subtract(at, { minutes })
	const interval = Duration.minutes(30)

	it("is fresh shortly after a success", () => {
		const ok = run("success", minutesAgo(20))
		assert.isFalse(isStale({ lastRun: ok, lastSuccess: ok }, interval, now))
	})

	it("is stale after a failed run, even with older data", () => {
		const ok = run("success", minutesAgo(20))
		assert.isTrue(isStale({ lastRun: run("failed", at), lastSuccess: ok }, interval, now))
	})

	it("is stale when the last success is more than two intervals old", () => {
		const ok = run("success", minutesAgo(70))
		assert.isTrue(isStale({ lastRun: ok, lastSuccess: ok }, interval, now))
	})
})

describe("shared views", () => {
	const mine = withView(withView({}, "mbank", "simple", { period: "6m", category: "akcyjny" }), "mbank", "pro", {
		steps: [],
		period: "1y",
	})
	it("keeps edits in the link across reloads and restores the original on exit", () => {
		const link = viewSession(mine, "mbank", "simple", { mode: "simple", period: "3m", columns: "3m,1y" })
		assert.isTrue(link.shared)
		assert.isUndefined(link.search.category)
		const edit = link.edit({ ...link.search, period: "1y", risk: ["wysokie"] })
		assert("query" in edit)
		const reopened = viewSession(mine, "mbank", "simple", edit.query)
		assert.isTrue(reopened.shared)
		assert.equal(reopened.search.period, "1y")
		assert.deepStrictEqual(reopened.saved, { mode: "simple", period: "6m", category: "akcyjny" })
		const back = viewSession(mine, "mbank", "simple", {})
		assert.isFalse(back.shared)
		assert.deepStrictEqual(back.search, reopened.saved)
	})
	it("keeps only the edited source and mode when explicitly saved", () => {
		const views = withView(mine, "coingecko", "simple", { period: "24h" })
		const link = viewSession(views, "mbank", "pro", { period: "1m", order: "1m,1y", locks: { "1m": 0 }, steps: [] })
		const edit = link.edit({ ...link.search, period: "3m", columns: "1y,bogus" })
		assert("query" in edit)
		const kept = viewSession(views, "mbank", "pro", edit.query).keep()
		assert.deepStrictEqual(kept, {
			...views,
			"pro.mbank": { mode: "pro", period: "3m", columns: "1y", steps: [], order: "1m,1y", locks: { "1m": 0 } },
		})
		assert.equal(views["pro.mbank"]?.period, "1y")
	})
	it("stays temporary after reset or clearing the last filter", () => {
		const shared = viewSession(mine, "mbank", "simple", { q: "test" })
		const reset = shared.edit({ mode: "simple" })
		assert("query" in reset)
		const reopened = viewSession(mine, "mbank", "simple", reset.query)
		assert.isTrue(reopened.shared)
		assert.equal(resolveView(TABLES.mbank, reopened.search).period, TABLES.mbank.defaultSort)
		assert.isUndefined(reopened.search.category)
	})
	it("keeps mode-only navigation personal and auto-saves ordinary edits", () => {
		const personal = viewSession(mine, "mbank", "pro", { mode: "pro" })
		assert.isFalse(personal.shared)
		const update = personal.edit({ ...personal.search, chart: true })
		assert("views" in update)
		assert.deepStrictEqual(update.views["pro.mbank"], { ...mine["pro.mbank"], chart: true })
	})
})

describe("provider tabs", () => {
	it("keeps the saved order and hidden tabs, and shows providers added since", () => {
		const tabs = readTabs(["coingecko", "-mbank", "retired", "coingecko"])
		assert.deepStrictEqual(tabs.slice(0, 2), [
			{ id: "coingecko", visible: true },
			{ id: "mbank", visible: false },
		])
		assert.deepStrictEqual(tabs.map((tab) => tab.id).toSorted(), [...SOURCE_IDS].toSorted())
		assert.isTrue(tabs.slice(2).every((tab) => tab.visible))
		assert.deepStrictEqual(readTabs(writeTabs(tabs)), tabs)
	})
	it("shows every tab when none is left visible", () => {
		assert.isTrue(readTabs(SOURCE_IDS.map((id) => "-" + id)).every((tab) => tab.visible))
	})
	it("travels with an exported configuration", () => {
		const file: Configuration = {
			version: 1,
			source: "mbank",
			mode: "simple",
			preferences: {
				sidebar: false,
				learned: false,
				dark: false,
				pro: false,
				drag: false,
				tabs: ["coingecko", "-mbank"],
			},
			views: { "simple.mbank": { mode: "simple" } },
		}
		const withTabs = (tabs: unknown) => ({ ...file, preferences: { ...file.preferences, tabs } })
		assert.deepStrictEqual(readConfiguration(file), { config: file, dropped: false })
		assert.deepStrictEqual(readConfiguration(withTabs(["-retired", "coingecko", "-mbank"])), {
			config: file,
			dropped: true,
		})
		assert.isUndefined(readConfiguration(withTabs("mbank")))
		assert.isUndefined(readConfiguration(withTabs([1])))
	})
})

describe("table view search params", () => {
	it("keeps locked columns in relative order when their old positions are past the end", () => {
		const view = resolveView(TABLES.mbank, { columns: "1m,3m,1y,risk", locks: { "1y": 5, "3m": 4, risk: 7 } })
		assert.deepStrictEqual(view.output.order, ["1m", "3m", "1y", "risk"])
	})
	it("recovers each saved view independently when an identifier changes", () => {
		const views = readViews({
			"simple.mbank": {
				mode: "simple",
				period: "bogus",
				columns: "1y,bogus",
				locks: { bogus: 1, "1y": 0 },
				order: "bogus,1y",
				ranges: { bogus: { min: 1 } },
			},
			"pro.mbank": {
				mode: "pro",
				steps: [
					{ column: "renamed", kind: "range", min: 5 },
					{ column: "mom", kind: "above", value: 1 },
				],
			},
			"simple.coingecko": { mode: "simple", period: "7d", columns: "price,cap" },
			"pro.coinpaprika": null,
		})
		assert.deepStrictEqual(views, {
			"simple.mbank": { mode: "simple", columns: "1y", locks: { "1y": 0 }, order: "1y" },
			"pro.mbank": { mode: "pro", steps: [{ column: "mom", kind: "above", value: 1 }] },
			"simple.coingecko": { mode: "simple", period: "7d", columns: "price,cap" },
		})
		assert.deepStrictEqual(parseViews("{"), {})
		assert.deepStrictEqual(parseViews("null"), {})
		assert.deepStrictEqual(parseViews(JSON.stringify(views)), views)
	})
	it("normalizes the URL for both saving and exporting across providers", () => {
		const views = withView({}, "mbank", "simple", { period: "bogus", columns: "1y,bogus" })
		assert.deepStrictEqual(views["simple.mbank"], { mode: "simple", columns: "1y" })
		const file: Configuration = {
			version: 1,
			source: "coingecko",
			mode: "simple",
			preferences: { sidebar: false, learned: false, dark: false, pro: false, drag: true },
			views: withView(views, "coingecko", "simple", {
				period: "1m",
				rank: "mom",
				sort: "mom",
				dir: "asc",
				steps: [{ column: "mom", kind: "above", value: 1 }],
			}),
		}
		assert.deepStrictEqual(file.views["simple.coingecko"], { mode: "simple", steps: [] })
		assert.deepStrictEqual(readConfiguration(JSON.parse(JSON.stringify(file))), { config: file, dropped: false })
	})
	it("only accepts ordered steps for highlights", () => {
		assert.deepStrictEqual(validateTableSearch({ rules: { "1m": { kind: "move", value: 1 } } }), {})
	})
	it("inserts new columns in default order and reorders only unlocked slots", () => {
		const config = { columns: "risk,1y,3m,mom", mode: "simple", locks: { "3m": 1 } } as const
		const { order, locks } = resolveView(TABLES.mbank, config).output
		assert.deepStrictEqual(order, ["1m", "3m", "1y", "mom", "risk"])
		const moved = moveColumn(order, locks, "mom", "1m")
		assert.deepStrictEqual(moved, ["mom", "3m", "1m", "1y", "risk"])
		assert.strictEqual(moveColumn(moved, locks, "3m", "1m"), moved)
		assert.strictEqual(moveColumn(moved, locks, "mom", "3m"), moved)
		const expanded = resolveView(TABLES.mbank, { ...config, columns: config.columns + ",6m", order: moved.join(",") })
		assert.deepStrictEqual(expanded.output.order, ["mom", "3m", "6m", "1m", "1y", "risk"])
	})
	it("locks a position without keeping the column on screen", () => {
		const locks = { "1m": 0 }
		const hidden = resolveView(TABLES.mbank, { period: "6m", locks }).output
		assert.deepStrictEqual(hidden.order, ["6m", "1y"])
		const shown = resolveView(TABLES.mbank, { period: "6m", columns: "1y,1m", locks }).output
		assert.deepStrictEqual(shown.order, ["1m", "6m", "1y"])
	})
	it("keeps only the columns that the period or a rule needs", () => {
		const simple = resolveView(TABLES.mbank, { period: "3y", columns: "1y" }).output
		assert.deepStrictEqual(simple.order, ["3y", "1y"])
		const steps = [{ kind: "range", column: "1y", min: 10 }] as const
		const pro = resolveView(TABLES.mbank, { mode: "pro", period: "1m", columns: "risk", steps: [...steps] })
		assert.sameMembers(pro.output.order, ["1y", "risk"])
		assert.strictEqual(pro.transforms.sort.id, "1y")
		const none = resolveView(TABLES.mbank, { mode: "pro", period: "1m", columns: "family", steps: [] })
		assert.sameMembers(none.output.order, ["1m", "family"])
	})
	it("numbers rows by their place in the list unless told otherwise", () => {
		assert.strictEqual(resolveView(TABLES.mbank, {}).output.numbers, "list")
		const search = validateTableSearch({ numbers: "overall" })
		assert.strictEqual(resolveView(TABLES.mbank, search).output.numbers, "overall")
		assert.isUndefined(validateTableSearch({ numbers: "all" }).numbers)
	})
	it("imports usable settings from an older export and reports retired columns", () => {
		const file: Configuration = {
			version: 1,
			source: "mbank",
			mode: "simple",
			preferences: { sidebar: false, learned: true, dark: true, pro: false, drag: true },
			views: {
				"simple.mbank": {
					mode: "simple",
					period: "3m",
					columns: "1y,retired",
					order: "retired,1y",
					locks: { retired: 0 },
					ranges: { retired: { min: 1 } },
				},
				"pro.coingecko": { mode: "pro", period: "7d", columns: "price,cap", steps: [] },
			},
		}
		const imported = readConfiguration(JSON.parse(JSON.stringify(file)))
		assert.deepStrictEqual(imported, {
			dropped: true,
			config: {
				...file,
				views: { ...file.views, "simple.mbank": { mode: "simple", period: "3m", columns: "1y", order: "1y" } },
			},
		})
	})
	it("imports the remaining views when a source has been retired", () => {
		const file = {
			version: 1,
			source: "mbank",
			mode: "simple",
			preferences: { sidebar: false, learned: true, dark: true, pro: false, drag: true },
			views: { "simple.mbank": { mode: "simple", period: "3m" }, "pro.retired": { mode: "pro" } },
		}
		const views = { "simple.mbank": { mode: "simple", period: "3m" } }
		assert.deepStrictEqual<unknown>(readConfiguration(file), { config: { ...file, views }, dropped: true })
		// Exported while the retired source was open: land on the default source.
		assert.deepStrictEqual<unknown>(readConfiguration({ ...file, source: "retired", mode: "pro" }), {
			config: { ...file, mode: "pro", views },
			dropped: true,
		})
		assert.isUndefined(readConfiguration({ ...file, views: { ...file.views, "pro.retired": { mode: "simple" } } }))
		assert.isUndefined(readConfiguration({ ...file, views: { ...file.views, pro: { mode: "pro" } } }))
		assert.isUndefined(readConfiguration({ ...file, views: { ...file.views, "bogus.mbank": { mode: "bogus" } } }))
	})
	it("validates the workspace structure before replacing saved views", () => {
		const file: Configuration = {
			version: 1,
			source: "mbank",
			mode: "simple",
			preferences: { sidebar: true, learned: true, dark: false, pro: false, drag: true },
			views: {
				"simple.mbank": {
					mode: "simple",
					order: "1y,1m",
					locks: { "1y": 0 },
					ranges: { "1m": { min: 3.2 } },
					category: ["akcyjny"],
				},
				"pro.coingecko": {
					mode: "pro",
					steps: [{ column: "cap", kind: "range", min: 5000 }],
					columns: "price,cap",
					chart: true,
				},
			},
		}
		assert.deepStrictEqual(readConfiguration(JSON.parse(JSON.stringify(file))), { config: file, dropped: false })
		assert.isUndefined(readConfiguration({ ...file, preferences: { ...file.preferences, drag: 1 } }))
		assert.isUndefined(readConfiguration({ ...file, views: { ...file.views, "pro.coingecko": null } }))
		assert.isUndefined(readConfiguration({ ...file, views: {} }))
		assert.isUndefined(readConfiguration({ ...file, version: 2 }))
	})
	it("keeps any exact threshold and lets Pro hide the summary period", () => {
		assert.strictEqual(validateTableSearch({ threshold: 10001 }).threshold, 10001)
		assert.isUndefined(validateTableSearch({ threshold: "Infinity" }).threshold)
		const view = resolveView(TABLES.mbank, { mode: "pro", period: "1m", columns: "1y,risk", steps: [] })
		assert.strictEqual(view.period, "1m")
		assert.notInclude(view.output.columns, "1m")
	})
	it("falls back to the source defaults for missing or invalid values", () => {
		const view = resolveView(TABLES.mbank, validateTableSearch({ sort: "nope", category: "x", threshold: "abc" }))
		assert.strictEqual(view.period, "1m")
		assert.strictEqual(view.transforms.filter.category, "all")
		assert.deepStrictEqual(view.output.columns, ["1m", "1y"])
		assert.deepStrictEqual(view.transforms.steps, [{ kind: "move", column: "1m", value: 5 }])
	})

	it("starts with a period highlight and offers ordered rules for every source", () => {
		for (const config of Object.values(TABLES)) {
			const simple = resolveView(config, {})
			const pro = resolveView(config, validateTableSearch({ mode: "pro" }))
			assert.deepStrictEqual(simple.transforms.steps, [
				{ kind: "move", column: config.defaultSort, value: config.defaultThreshold },
			])
			assert.deepStrictEqual(
				pro.transforms.steps.map((s) => s.kind),
				["range", "first", "above"],
			)
			assert.include(config.stops, config.defaultThreshold)
			assert.include(pro.output.columns, pro.period)
			assert.include(pro.output.columns, pro.transforms.sort.id)
		}
	})
	it("keeps Simple to its one highlight, even when a link carries more steps", () => {
		const view = resolveView(
			TABLES.mbank,
			validateTableSearch({ mode: "simple", steps: [{ column: "mom", kind: "top", value: 3 }] }),
		)
		assert.deepStrictEqual(
			view.transforms.steps.map((s) => s.kind),
			["move"],
		)
		assert.notInclude(view.output.columns, "mom")
	})
	it("Simple: changing the period moves only a sort that was on the old period", () => {
		const change = (search: TableSearch) => {
			const next = { ...search, ...periodChange(resolveView(TABLES.mbank, search), "3m") }
			return resolveView(TABLES.mbank, next)
		}
		const plain = change({ period: "1m" })
		assert.deepStrictEqual(plain.transforms.sort, { id: "3m", desc: true })
		assert.strictEqual(plain.transforms.steps[0]?.column, "3m")
		assert.notInclude(plain.output.columns, "1m")
		assert.deepStrictEqual(change({ period: "1m", sort: "1m", dir: "asc" }).transforms.sort, { id: "3m", desc: false })
		assert.deepStrictEqual(change({ period: "1m", sort: "name", dir: "asc" }).transforms.sort, {
			id: "name",
			desc: false,
		})
		assert.strictEqual(change({ period: "1m", rank: "period" }).transforms.rank, "3m")
	})
	it("Pro: choosing what the summary shows changes nothing else", () => {
		for (const raw of [{ mode: "pro" }, { mode: "pro", steps: [], rank: "period" }] as const) {
			const search = validateTableSearch(raw)
			const before = resolveView(TABLES.mbank, search)
			const after = resolveView(TABLES.mbank, { ...search, ...periodChange(before, "1y") })
			assert.strictEqual(after.period, "1y")
			assert.deepStrictEqual({ ...after, period: before.period }, before)
		}
	})
	it("round-trips an ordered list, including repeated measures, a market rank and an empty list", () => {
		const steps: Step[] = [
			{ column: "marketRank", kind: "range", max: 100 },
			{ column: "period", kind: "move", value: 15 },
			{ column: "period", kind: "bottom", value: 5 },
		]
		const raw = { mode: "pro", period: "24h", columns: "price", steps }
		const view = resolveView(TABLES.coingecko, validateTableSearch(JSON.parse(JSON.stringify(raw))))
		assert.deepStrictEqual(view.output.columns, ["24h", "price", "marketRank"])
		assert.deepStrictEqual(
			view.transforms.steps,
			steps.map((s) => (s.column === "period" ? { ...s, column: "24h" } : s)),
		)
		assert.deepStrictEqual(
			resolveView(TABLES.coingecko, validateTableSearch({ ...raw, steps: [] })).transforms.steps,
			[],
		)
	})
	it("crypto: the period drives the default sort; threshold is kept", () => {
		const view = resolveView(TABLES.coingecko, validateTableSearch({ period: "7d", threshold: "20" }))
		assert.strictEqual(view.transforms.sort.id, "7d")
		assert.strictEqual(view.period, "7d")
		assert.deepStrictEqual(view.transforms.steps, [{ kind: "move", column: "7d", value: 20 }])
	})

	it("funds: ?sort=mom&category=dłużny", () => {
		const view = resolveView(TABLES.mbank, validateTableSearch({ sort: "mom", category: "dłużny" }))
		assert.strictEqual(view.transforms.sort.id, "mom")
		assert.strictEqual(view.transforms.filter.category, "dłużny")
	})
})

describe("source filters", () => {
	const fund: SnapshotRow = {
		instrumentId: 1,
		externalId: "1",
		name: "Spółki",
		symbol: null,
		category: "akcyjny",
		currency: "PLN",
		capturedAt: "2026-11-16T12:00:00Z",
		asOf: "2026-11-16",
		value: 100,
		metrics: {},
		metadata: { riskName: "wysokie", umbrella: "Test FIO" },
	}

	it("combines dates with inclusive ranges at displayed return precision and drops missing values", () => {
		const row = { ...fund, metrics: { change_1m: 4.999 } }
		const rows = [row, { ...row, asOf: null }, fund, { ...row, metrics: { change_1m: 5.01 } }]
		const filter = validateTableSearch({
			date: fund.asOf,
			ranges: { "1m": { min: 5, max: 5 }, "1y": { max: "Infinity" } },
		})
		assert.deepStrictEqual(filterRows(rows, "all", filter, TABLES.mbank.columns), [row])
	})
	it("keeps ranks stable across ties and excludes missing returns", () => {
		const column = TABLES.mbank.columns.find((c) => c.id === "1m")!
		const rows = [-2, 1, 1, 4].map((change_1m) => ({ ...fund, metrics: { change_1m } }))
		const stats = distribution([...rows, fund], column)
		assert.deepStrictEqual(stats.values, [-2, 1, 1, 4])
		assert.strictEqual(stats.ranks.get(1), 0.25)
		assert.isTrue(evaluate(1, { kind: "top", value: 2 }, stats, "percent"))
		assert.isFalse(evaluate(1, { kind: "above", value: 1 }, stats, "percent"))
		assert.isTrue(evaluate(-2, { kind: "bottom", value: 1 }, stats, "percent"))
		assert.strictEqual(evaluate(-2, { kind: "scale", value: 0 }, stats, "percent"), 0)
		assert.isFalse(evaluate(null, { kind: "bottom", value: 1 }, stats, "percent"))
		assert.deepStrictEqual(summary(stats.values), { median: 1, gained: 0.75 })
		assert.deepStrictEqual(summary([-3, 2]), { median: -0.5, gained: 0.5 })
		assert.isNull(summary([]))
		assert.strictEqual(valuationCutoff([{ ...fund, asOf: null }, fund]), "2026-11-11")
	})

	it("restores shared analysis options and drops unavailable columns and unsafe rules", () => {
		const view = resolveView(
			TABLES.coingecko,
			validateTableSearch({
				mode: "pro",
				period: "7d",
				columns: "price,7d,mom,price",
				chart: true,
				only: true,
				rank: "price",
				steps: [
					{ column: "price", kind: "scale", value: 0 },
					{ column: "mom", kind: "above", value: 5 },
					{ column: "period", kind: "top", value: -1 },
				],
			}),
		)
		assert.deepStrictEqual(view.output.columns, ["7d", "price"])
		assert.deepStrictEqual(view.transforms.steps, [{ column: "price", kind: "scale", value: 0 }])
		assert.isTrue(view.transforms.only && view.output.chart)
		assert.strictEqual(view.transforms.rank, "price")
	})

	const sample = [8, 7, 6, 5, 4, 3].map((change_1m, i) => ({
		...fund,
		instrumentId: i + 10,
		metrics: { change_1m, change_1y: i === 0 ? -1 : 12 },
	}))
	it("runs cutoffs in order and excludes previews from the returned rows and later highlights", () => {
		const min = { kind: "range", column: "1y", min: 10 } as const
		const top = { kind: "first", column: "period", value: 2 } as const
		const mark = { kind: "above", column: "period", value: 3 } as const
		const run = (steps: Array<typeof min | typeof top | typeof mark>) =>
			applyRules(TABLES.mbank, resolveView(TABLES.mbank, { mode: "pro", steps }), sample)
		const result = run([min, top, mark])
		assert.deepStrictEqual(
			result.stages.map((s) => [s.before, s.count]),
			[
				[6, 5],
				[5, 2],
				[2, 2],
			],
		)
		assert.deepStrictEqual(result.rows, sample.slice(1, 3))
		assert.deepStrictEqual(result.outside, sample.slice(3, 5))
		assert.isFalse(result.marks.has(sample[3]!))
		assert.deepStrictEqual(run([top, min]).rows, [sample[1]!])
		assert.deepStrictEqual(run([top, min]).outside, [])
	})
	it("filters between two ends, and keeps missing values only while neither end has a limit", () => {
		const run = (bounds: { min?: number; max?: number }) => {
			const steps = [{ kind: "range", column: "1m", ...bounds } as const]
			return applyRules(TABLES.mbank, resolveView(TABLES.mbank, { mode: "pro", steps }), [fund, ...sample]).rows
		}
		const missing = { ...fund, metrics: {} }
		assert.deepStrictEqual(run({ min: 4, max: 6 }), sample.slice(2, 5))
		assert.deepStrictEqual(run({ max: 4 }).includes(sample[4]!), true)
		const all = resolveView(TABLES.mbank, { mode: "pro", steps: [{ kind: "range", column: "1m" }] })
		assert.deepStrictEqual(applyRules(TABLES.mbank, all, [missing]).rows, [missing])
	})
	it("reads a filter saved with one end", () => {
		const steps = [
			{ column: "1y", kind: "min", value: 10 },
			{ column: "cap", kind: "max", value: 5 },
			{ column: "1y", kind: "range", min: "x", max: 3, value: 1 },
		]
		assert.deepStrictEqual(validateTableSearch({ steps }).steps, [
			{ column: "1y", kind: "range", min: 10 },
			{ column: "cap", kind: "range", max: 5 },
			{ column: "1y", kind: "range", max: 3 },
		])
	})
	it("turns ranges saved in Pro into cards that filter first, and keeps the percentile's", () => {
		const query = { mode: "pro", ranges: { "1y": { min: 10 }, rank: { min: 50 } }, rank: "1y" } as const
		const { search } = viewSession({}, "mbank", "pro", query)
		assert.deepStrictEqual(search.ranges, { rank: { min: 50 } })
		assert.deepStrictEqual(search.steps, [
			{ column: "1y", kind: "range", min: 10 },
			{ column: "1y", kind: "range", min: 10 },
			{ column: "mom", kind: "first", value: 5 },
			{ column: "period", kind: "above", value: 5 },
		])
		assert.deepStrictEqual(viewSession({}, "mbank", "pro", search).search, search)
		const saved = withView({}, "mbank", "pro", { ...query, steps: [] })["pro.mbank"]
		assert.deepStrictEqual(saved?.steps, [{ column: "1y", kind: "range", min: 10 }])
		const simple = { mode: "simple", ranges: { "1y": { min: 10 } } } as const
		assert.deepStrictEqual(viewSession({}, "mbank", "simple", simple).search, simple)
	})
	it("a filter without limits leaves the rows just outside a rank in place", () => {
		const steps = [
			{ kind: "first", column: "1m", value: 2 },
			{ kind: "range", column: "1m" },
		] as const
		const view = resolveView(TABLES.mbank, { mode: "pro", steps: [...steps] })
		const result = applyRules(TABLES.mbank, view, sample)
		assert.deepStrictEqual(result.outside, sample.slice(2, 4))
		assert.strictEqual(result.boundary?.index, 0)
	})
	it("counts every value on a scale whose ends have no limit", () => {
		const view = resolveView(TABLES.mbank, { mode: "pro", steps: [{ kind: "range", column: "1m", min: 0, max: 20 }] })
		const rows = [-60, -10, 0, 20, 40, 95].map((change_1m) => ({ ...fund, metrics: { change_1m } }))
		const [stage] = applyRules(TABLES.mbank, view, rows).stages
		const bins = histogram(stage!, [-Infinity, -10, 0, 10, 20, 30, 40, Infinity])
		assert.strictEqual(
			bins.reduce((sum, bin) => sum + bin.total, 0),
			6,
		)
		assert.strictEqual(
			bins.reduce((sum, bin) => sum + bin.matched, 0),
			2,
		)
	})
	it("keeps an exact bottom N in a tie, excludes missing values and reverses the default ordering", () => {
		const steps = [{ kind: "last", column: "period", value: 1 }] as const
		const view = resolveView(TABLES.mbank, { mode: "pro", steps: [...steps] })
		const tied = { ...sample[5]!, instrumentId: 25 }
		const result = applyRules(TABLES.mbank, view, [fund, tied, ...sample])
		assert.isFalse(view.transforms.sort.desc)
		assert.deepStrictEqual(result.rows, [sample[5]!])
		assert.deepStrictEqual(result.outside, [tied, sample[4]!])
	})
	it("unions highlights without changing the rank population or including preview rows", () => {
		const view = resolveView(TABLES.mbank, {
			mode: "pro",
			only: true,
			steps: [
				{ kind: "first", column: "period", value: 4 },
				{ kind: "above", column: "period", value: 7 },
				{ kind: "bottom", column: "period", value: 1 },
			],
		})
		const result = applyRules(TABLES.mbank, view, sample)
		assert.deepStrictEqual(result.rows, [sample[0]!, sample[3]!])
		assert.deepStrictEqual(result.outside, [])
		assert.deepStrictEqual(
			result.stages.map((s) => s.count),
			[4, 1, 1],
		)
	})
	it("keeps the histogram in sync with displayed percentage precision and tied highlights", () => {
		const view = resolveView(TABLES.mbank, {
			mode: "pro",
			steps: [
				{ kind: "range", column: "period", min: 5 },
				{ kind: "top", column: "period", value: 1 },
			],
		})
		const rows = [4.999, 5.25, 5.25].map((change_1m) => ({ ...fund, metrics: { change_1m } }))
		const result = applyRules(TABLES.mbank, view, rows)
		for (const stage of result.stages) {
			const bins = histogram(stage, [0, 1, 5, 10])
			assert.strictEqual(
				bins.reduce((sum, b) => sum + b.matched, 0),
				stage.count,
			)
		}
	})
	it("shows momentum as a unitless score alongside percentage returns and exports it as a number", () => {
		const row = { ...fund, metrics: { change_1m: 8.42, change_3m: 15.92, change_6m: 33, change_1y: 42.11 } }
		const score = TABLES.mbank.columns.find((c) => c.id === "mom")!
		const month = TABLES.mbank.columns.find((c) => c.id === "1m")!
		assert(score.format === "number")
		assert(month.format === "percent")
		assert.strictEqual(metricFormat[score.format](score.value(row)!), "18.96")
		assert.strictEqual(metricFormat[month.format](month.value(row)!), "+8.42%")
		const [headings, record] = csv(TABLES.mbank, [score, month], [row]).split("\r\n")
		assert.isTrue(headings!.endsWith('"Momentum","1 month (%)"'))
		assert.isTrue(record!.endsWith(",18.96,8.42"))
	})
	it("exports selected measurements in row order and quotes spreadsheet text", () => {
		const column = TABLES.mbank.columns.find((c) => c.id === "1m")!
		const text = csv(TABLES.mbank, [column], [{ ...fund, name: '=X,"Y"', metrics: { change_1m: -2.3 } }, fund])
		const lines = text.split("\r\n")
		assert.include(lines[0]!, "1 month (%)")
		assert.notInclude(lines[0]!, "1 year")
		assert.include(lines[1]!, `"'=X,""Y"""`)
		assert.isTrue(lines[1]!.endsWith(",-2.3"))
		assert.include(lines[2]!, "Spółki")
	})
	it("does not mark timely peers as old just because one fund is newer", () => {
		const rows = ["2026-12-15", "2026-12-15", "2026-12-18", "2026-12-10", "2026-12-09"].map((asOf) => ({
			...fund,
			asOf,
		}))
		assert.strictEqual(valuationCutoff(rows), "2026-12-10")
	})
	it("combines category and risk with Polish names and fund families", () => {
		assert.deepStrictEqual(filterRows([fund], "akcyjny", { q: "SPOLKI", risk: "wysokie" }), [fund])
		assert.deepStrictEqual(filterRows([fund], "all", { q: "fio" }), [fund])
		assert.deepStrictEqual(filterRows([fund], "dłużny", { q: "fio" }), [])
		assert.deepStrictEqual(filterRows([fund], "all", { risk: "niskie" }), [])
	})

	it("unions values within a facet and intersects the facets", () => {
		const search = validateTableSearch({
			category: ["akcyjny", "mieszany"],
			risk: ["wysokie", "niskie"],
			family: ["Test FIO", "Other"],
			q: "fio spolki",
		})
		const view = resolveView(TABLES.mbank, search)
		const rows = [
			fund,
			{ ...fund, category: "dłużny" },
			{ ...fund, metadata: { ...fund.metadata, umbrella: "Third FIO" } },
		]
		assert.deepStrictEqual(filterRows(rows, view.transforms.filter.category, view.transforms.filter), [fund])
	})
	it("lists only the filters set from a column", () => {
		const search = validateTableSearch({
			category: "akcyjny",
			q: "pko",
			risk: ["wysokie"],
			ranges: { "1y": { min: 5 } },
		})
		const props = { config: TABLES.mbank, view: resolveView(TABLES.mbank, search), rows: [], update: () => {} }
		assert.deepStrictEqual(
			activeFilters(props).map((item) => item.id),
			["risk", "1y"],
		)
		const coins = { ...props, config: TABLES.coingecko }
		coins.view = resolveView(TABLES.coingecko, validateTableSearch({ ranges: { cap: { min: 1e9 } } }))
		assert.strictEqual(activeFilters(coins)[0]?.value, "≥ " + formatCap(1e9))
	})
})

describe("price history", () => {
	const capturedAt = "2026-11-16T12:00:00Z"
	it("places funds by valuation date and keeps the newest price for a date", () => {
		const points = toPoints("fund", [
			{ capturedAt, asOf: "2026-11-14", value: 104 },
			{ capturedAt, asOf: "2026-11-15", value: 105 },
			{ capturedAt, asOf: "2026-11-14", value: 103 },
			{ capturedAt, asOf: "2026-11-13", value: null },
		])
		assert.deepStrictEqual(
			points.map((p) => p.v),
			[104, 105],
		)
		assert.deepStrictEqual(
			coveredRanges(points).map((range) => range.id),
			["max"],
		)
	})

	it("offers ranges with enough observations and clips from the latest quote", () => {
		const points = toPoints("crypto", [
			{ capturedAt, asOf: null, value: 13 },
			{ capturedAt: "2026-11-16T06:00:00Z", asOf: null, value: 12 },
			{ capturedAt: "2026-10-10T00:00:00Z", asOf: null, value: 11 },
		])
		assert.strictEqual(pickRange(points, "1y"), "max")
		assert.strictEqual(pickRange(points, "1m"), "1m")
		assert.deepStrictEqual(
			clip(points, rangeWindow("1m", points)).map((p) => p.v),
			[12, 13],
		)
	})
})

describe("move highlights", () => {
	it("compares the printed change in both directions and supports off", () => {
		assert.isTrue(isHighlighted(4.999, 5))
		assert.isTrue(isHighlighted(-5, 5))
		assert.isFalse(isHighlighted(-4.99, 5))
		assert.isFalse(isHighlighted(10, 0))
		assert.strictEqual(formatPercent(-0.002), "0.00%")
		assert.strictEqual(formatPercent(4.999), "+5.00%")
	})
})

it("leaves gaps in stale prices and centers flat histories", () => {
	const { plotted } = chartSeries("crypto", [
		{ t: 0, v: 1 },
		{ t: 86400000, v: 1 },
		{ t: 864000000, v: 1 },
	])
	assert.deepStrictEqual(
		plotted.map((p) => [p.x, p.y, p.breakBefore]),
		[
			[0, 50, true],
			[10, 50, false],
			[100, 50, true],
		],
	)
})
