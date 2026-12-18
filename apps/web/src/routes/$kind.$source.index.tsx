import { SOURCES } from "@fundstats/shared/sources"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Settings2 } from "lucide-react"
import { useRef, useState } from "react"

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
import { useResults } from "#/web/results.ts"
import { canHighlight, resolveView, type TableSearch } from "#/web/search.ts"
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
	const customize = useRef<HTMLButtonElement>(null)
	function closeSettings() {
		setOpen(false)
		customize.current?.focus()
	}
	const results = useResults(config, view, data.rows)
	const period = results.numeric.find((c) => c.id === view.period)!
	const { values } = distribution(results.sorted, period)
	const totals = summary(values)
	function changePeriod(id: string) {
		update({
			period: id,
			sort: undefined,
			dir: undefined,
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
		<section className={open ? "studio expanded" : "studio"} data-pro={view.pro}>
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
						ref={customize}
						aria-expanded={open}
						aria-controls="settings"
						onClick={() => {
							setOpen(!open)
						}}
						className="control customize"
						aria-label={l.customize}
					>
						<Settings2 />
						<span>{l.customize}</span>
					</button>
				</div>
			</div>
			<div className="work">
				{open && (
					<Settings
						key={source}
						{...controls}
						close={closeSettings}
						reset={() => {
							closeSettings()
							remember({ columns: undefined })
							navigate({ search: { mode: defaults.mode }, replace: true })
						}}
					/>
				)}
				<div className="sheet">
					<div className="toolbar">
						<Toolbar
							filteredCount={results.filteredCount}
							stages={results.stages}
							{...controls}
							changePeriod={changePeriod}
							total={results.sorted.length}
						/>
						<div className="summary">
							{totals && (
								<>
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
								</>
							)}
							{view.transforms.steps.some(canHighlight) && (
								<label className="only">
									<input
										type="checkbox"
										checked={view.transforms.only}
										onChange={(e) => update({ only: e.target.checked || undefined })}
									/>
									{l.only}
								</label>
							)}
						</div>
					</div>
					{results.sorted.length > 0 && view.output.chart && <Distribution values={values} period={period.header} />}
					{results.sorted.length > 0 && (
						<>
							<DataTable
								key={source + defaults.mode}
								cutoff={valuationCutoff(data.rows)}
								{...controls}
								results={results}
								onSortChange={sortBy}
							/>
							<a href="#top" className="back-top">
								{l.top}
							</a>
						</>
					)}
				</div>
			</div>
		</section>
	)
}
