import { SOURCES } from "@fundstats/shared/sources"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Search, SlidersHorizontal, X } from "lucide-react"
import { useState, useMemo } from "react"

import { distribution, newestValuation, summary } from "#/web/analysis.ts"
import { latestQuery } from "#/web/api.ts"
import { DataTable } from "#/web/components/DataTable.tsx"
import { Distribution } from "#/web/components/Distribution.tsx"
import { ExportMenu } from "#/web/components/ExportMenu.tsx"
import { Settings } from "#/web/components/Settings.tsx"
import { SourceStatusBar } from "#/web/components/SourceStatusBar.tsx"
import { csv } from "#/web/csv.ts"
import { risk, riskLabel } from "#/web/filters.ts"
import { formatCap, formatPercent } from "#/web/format.ts"
import { labels as l } from "#/web/labels.ts"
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
	const view = resolveView(config, search)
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
			columns: [id, ...view.output.columns.slice(1).filter((k) => k !== id)].join(","),
			rules,
			rank: view.transforms.rank === id ? "period" : (view.transforms.rank ?? undefined),
		})
	}
	const risks = useMemo(() => Array.from(new Set(data.rows.map(risk).filter((v) => v !== null))), [data.rows])
	const update = (patch: Partial<TableSearch>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })
	const sortBy = (sort: string, desc: boolean) =>
		update({
			sort,
			dir: desc ? "desc" : "asc",
			period: view.period,
		})
	const filtered =
		view.transforms.only ||
		search.q ||
		(view.transforms.filter.category && view.transforms.filter.category !== "all") ||
		search.risk ||
		search.floor
	const placeholder = config.categories ? l.fundSearch : l.coinSearch

	return (
		<section className={open ? "studio expanded" : "studio"}>
			<div className="heading">
				<div>
					<h1>
						{info.name} {config.categories ? l.funds : l.coins}
					</h1>
					<SourceStatusBar status={data.source} rows={data.rows} />
				</div>
				<div className="actions">
					<ExportMenu source={source} getCsv={() => csv(config, results.numeric, results.sorted)} />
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
						config={config}
						view={view}
						update={update}
						close={() => setOpen(false)}
						reset={() => {
							setOpen(false)
							navigate({ search: {}, replace: true })
						}}
					/>
				)}
				<div className="sheet">
					<div className="filters">
						<label className="search">
							<Search aria-hidden="true" />
							<input
								key={source}
								type="search"
								maxLength={63}
								placeholder={placeholder}
								aria-label={placeholder}
								value={search.q ?? ""}
								onChange={(event) => update({ q: event.target.value || undefined })}
							/>
						</label>
						{config.categories ? (
							<>
								<select
									aria-label={l.category}
									value={view.transforms.filter.category ?? "all"}
									onChange={(event) =>
										update({ category: event.target.value === "all" ? undefined : event.target.value })
									}
								>
									<option value="all">{l.category}</option>
									{config.categories.map((c) => (
										<option key={c.value} value={c.value}>
											{c.label}
										</option>
									))}
								</select>
								<select
									aria-label={l.risk}
									value={search.risk ?? ""}
									onChange={(event) => update({ risk: event.target.value || undefined })}
								>
									<option value="">{l.risk}</option>
									{risks.map((name) => (
										<option key={name} value={name}>
											{riskLabel(name)}
										</option>
									))}
								</select>
							</>
						) : (
							<select
								aria-label={`${l.marketFloor} (${info.currency})`}
								value={search.floor ?? 0}
								onChange={(event) => update({ floor: Number(event.target.value) || undefined })}
							>
								<option value={0}>{l.cap}</option>
								{[...new Set([1e8, 1e9, 1e10, 1e11, ...(search.floor ? [search.floor] : [])])].map((value) => (
									<option key={value} value={value}>
										≥ {formatCap(value)} {info.currency}
									</option>
								))}
							</select>
						)}
						<select aria-label={l.period} value={view.period} onChange={(event) => changePeriod(event.target.value)}>
							{config.columns
								.filter((c) => c.format === "percent")
								.map((c) => (
									<option key={c.id} value={c.id}>
										{c.header}
									</option>
								))}
						</select>
					</div>
					{filtered ? (
						<div className="results">
							<span role="status">
								{results.sorted.length} {l.of} {data.rows.length} {l.results}
							</span>
							<button
								type="button"
								onClick={() =>
									update({ category: undefined, risk: undefined, q: undefined, floor: undefined, only: undefined })
								}
							>
								{l.clear}
							</button>
						</div>
					) : null}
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
					{view.output.chart && <Distribution values={values} period={period.header} />}
					<DataTable
						latest={newestValuation(data.rows)}
						config={config}
						results={results}
						view={view}
						onSortChange={sortBy}
					/>
					<a href="#top" className="back-top">
						{l.top}
					</a>
				</div>
			</div>
		</section>
	)
}
