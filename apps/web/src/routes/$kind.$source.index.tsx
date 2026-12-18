import { SOURCES } from "@fundstats/shared/sources"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { SlidersHorizontal, X } from "lucide-react"
import { useState } from "react"

import { distribution, valuationCutoff, summary } from "#/web/analysis.ts"
import { latestQuery } from "#/web/api.ts"
import { DataTable } from "#/web/components/DataTable.tsx"
import { Distribution } from "#/web/components/Distribution.tsx"
import { ExportMenu } from "#/web/components/ExportMenu.tsx"
import { Settings } from "#/web/components/Settings.tsx"
import { SourceStatusBar } from "#/web/components/SourceStatusBar.tsx"
import { Toolbar } from "#/web/components/Toolbar.tsx"
import { csv } from "#/web/csv.ts"
import { formatPercent } from "#/web/format.ts"
import { labels as l } from "#/web/labels.ts"
import { useDisplay } from "#/web/mode.ts"
import { setPref } from "#/web/prefs.ts"
import { useResults } from "#/web/results.ts"
import { resolveView, type TableSearch } from "#/web/search.ts"
import { getTable } from "#/web/tables/index.ts"

export const Route = createFileRoute("/$kind/$source/")({ component: SourceTablePage })

function SourceTablePage() {
	const { source } = Route.useParams()
	const info = SOURCES[source]
	const { data } = useSuspenseQuery(latestQuery(source))
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const config = getTable(source)
	const { defaults, remember } = useDisplay(source)
	const view = resolveView(config, { ...defaults, ...search })
	const [open, setOpen] = useState(false)
	const results = useResults(config, view, data.rows)
	const period = results.numeric[0]!
	const { values } = distribution(results.sorted, period)
	const totals = summary(values)
	function changePeriod(id: string) {
		const rules = { ...view.transforms.rules }
		delete rules[id]
		update({
			period: id,
			sort: id,
			dir: "desc",
			columns: [id, ...view.output.columns.slice(view.pro ? 0 : 1).filter((k) => k !== id)].join(","),
			rules,
			rank: view.transforms.rank === id ? "period" : (view.transforms.rank ?? undefined),
		})
	}

	const update = (patch: Partial<TableSearch>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })
	const sortBy = (sort: string, desc: boolean) =>
		update({
			sort,
			dir: desc ? "desc" : "asc",
			period: view.period,
		})
	const controls = { config, view, update, remember, rows: data.rows }
	return (
		<section
			className={open ? "studio expanded" : "studio"}
			data-pro={view.pro}
			data-wide={view.output.wide}
			data-compact={view.output.compact}
		>
			<div className="heading">
				<div>
					<h1>
						{info.name} {config.categories ? l.funds : l.coins}
					</h1>
					<SourceStatusBar status={data.source} rows={data.rows} />
				</div>
				<div className="actions">
					<ExportMenu view={view} getCsv={() => csv(config, results.numeric, results.sorted)} />
					<button
						type="button"
						aria-expanded={open}
						aria-controls="settings"
						onClick={() => {
							setPref("learned", true)
							setOpen(!open)
						}}
						className="control primary"
					>
						<SlidersHorizontal />
						{l.customize}
					</button>
				</div>
			</div>
			<div className="hint">
				<span>{l.hint}</span>
				<button aria-label={l.dismiss} type="button" onClick={() => setPref("learned", true)}>
					<X />
				</button>
			</div>
			<div className="work">
				{open && (
					<Settings
						key={source}
						{...controls}
						changePeriod={changePeriod}
						close={() => setOpen(false)}
						reset={() => {
							setOpen(false)
							remember({ columns: undefined, spark: undefined, compact: undefined, wide: undefined })
							navigate({ search: { mode: defaults.mode }, replace: true })
						}}
					/>
				)}
				<div className="sheet">
					<div className="toolbar">
						<Toolbar {...controls} changePeriod={changePeriod} total={results.sorted.length} />
						{totals && (
							<div className="summary">
								<span>{period.header}</span>
								<span>
									{l.median} <strong>{formatPercent(totals.median)}</strong>
								</span>
								<span>
									<strong>{Math.round(totals.gained * 100)}%</strong> {l.gained}
								</span>
								{values.length !== results.sorted.length && (
									<span>
										{l.missing} {results.sorted.length - values.length}
									</span>
								)}
							</div>
						)}
					</div>
					{view.output.chart && <Distribution values={values} period={period.header} />}
					<DataTable cutoff={valuationCutoff(data.rows)} {...controls} results={results} onSortChange={sortBy} />
					<a href="#top" className="back-top">
						{l.top}
					</a>
				</div>
			</div>
		</section>
	)
}
