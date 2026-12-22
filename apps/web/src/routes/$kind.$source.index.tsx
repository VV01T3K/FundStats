import { SOURCES } from "@fundstats/shared/sources"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Link2 } from "lucide-react"
import { useState } from "react"

import { distribution, valuationCutoff, summary } from "#/web/analysis.ts"
import { latestQuery } from "#/web/api.ts"
import { Choice } from "#/web/components/Controls.tsx"
import { DataTable } from "#/web/components/DataTable.tsx"
import { Distribution } from "#/web/components/Distribution.tsx"
import { EmptyResults } from "#/web/components/EmptyResults.tsx"
import { ExportMenu } from "#/web/components/ExportMenu.tsx"
import { SourceStatusBar } from "#/web/components/SourceStatusBar.tsx"
import { TableJumps } from "#/web/components/TableJumps.tsx"
import { Toolbar } from "#/web/components/Toolbar.tsx"
import { csv } from "#/web/csv.ts"
import { formatPercent } from "#/web/format.ts"
import { labels as l } from "#/web/labels.ts"
import { useDisplay } from "#/web/mode.ts"
import { useResults } from "#/web/results.ts"
import { canHighlight, periodChange, resolveView, type TableSearch } from "#/web/search.ts"
import { getTable } from "#/web/tables/index.ts"

export const Route = createFileRoute("/$kind/$source/")({ component: SourceTablePage })

function SourceTablePage() {
	const { source } = Route.useParams()
	const info = SOURCES[source]
	const { data } = useSuspenseQuery(latestQuery(source))
	const query = Route.useSearch()
	const navigate = Route.useNavigate()
	const config = getTable(source)
	const { search, mode, shared, edit, keep, personalQuery, snapshot, restore } = useDisplay(source, query)
	const view = resolveView(config, search)
	// The value under a slider being dragged. Only the results use it; every edit starts from the saved view.
	// It belongs to the view it was dragged in, so it lapses when that view changes.
	const saved = JSON.stringify([source, search])
	const [draft, setDraft] = useState<{ saved: string; patch: TableSearch }>()
	if (draft && draft.saved !== saved) setDraft(undefined)
	const preview = (patch?: TableSearch) => setDraft(patch && { saved, patch })
	const shown = draft?.saved === saved ? resolveView(config, { ...search, ...draft.patch }) : view
	const [sought, seek] = useState<number>()
	const results = useResults(config, shown, data.rows)
	// The summary may be about a period whose column is hidden.
	const periods = config.columns.filter((c) => c.format === "percent")
	const period = periods.find((c) => c.id === view.period)!
	const { values } = distribution(results.sorted, period)
	const totals = summary(values)
	const changePeriod = (id: string) => update(periodChange(view, id))
	const replace = (next: TableSearch) => navigate({ search: next, replace: true, resetScroll: false })
	function change(next: TableSearch) {
		const link = edit(next)
		if (link) replace(link)
		preview(undefined)
	}
	function update(patch: TableSearch) {
		change({ ...search, ...patch })
	}
	const sortBy = (sort: string, desc: boolean) =>
		update({
			sort,
			dir: desc ? "desc" : "asc",
			period: view.period,
		})
	const controls = { config, view, update, rows: data.rows, seek }
	const empty = !results.sorted.length && (
		<EmptyResults {...controls} stages={results.stages} filteredCount={results.filteredCount} />
	)
	return (
		<section className="studio" data-pro={view.pro}>
			<div className="heading">
				<div>
					<h1>
						{info.name} {config.categories ? l.funds : l.coins}
					</h1>
					<SourceStatusBar status={data.source} />
				</div>
				<div className="actions">
					<ExportMenu
						view={view}
						search={search}
						snapshot={snapshot}
						restore={restore}
						getCsv={() => csv(config, results.numeric, results.sorted)}
					/>
				</div>
			</div>
			{shared && (
				<div className="shared-view">
					<strong>
						<Link2 aria-hidden="true" />
						{l.sharedView}
					</strong>
					<button
						type="button"
						className="control primary"
						onClick={() => {
							keep()
							replace(personalQuery)
						}}
					>
						{l.keepView}
					</button>
					<button type="button" className="link" onClick={() => replace(personalQuery)}>
						{l.backToMine}
					</button>
				</div>
			)}
			<div className="work">
				<div className="sheet">
					<div className="toolbar">
						<Toolbar
							key={source}
							stages={results.stages}
							{...controls}
							changePeriod={changePeriod}
							preview={preview}
							sought={sought}
						/>
						<div className="summary">
							{view.pro ? (
								<Choice label={l.summarize} items={periods} value={view.period} change={changePeriod} />
							) : (
								totals && <span>{period.header}</span>
							)}
							{totals && (
								<>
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
							<span role="status">
								{results.sorted.length < data.rows.length && results.sorted.length + " " + l.of + " "}
								{data.rows.length} {config.categories ? l.funds : l.coins}
							</span>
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
					{data.rows.length > 0 ? (
						<DataTable
							key={source + mode}
							cutoff={valuationCutoff(data.rows)}
							{...controls}
							results={results}
							onSortChange={sortBy}
							reset={() => change({ mode })}
							empty={empty}
						/>
					) : (
						empty
					)}
				</div>
			</div>
			<TableJumps key={source} />
		</section>
	)
}
