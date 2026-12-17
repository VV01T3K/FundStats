import { SOURCES } from "@fundstats/shared/sources"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, notFound } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"

import { historyQuery, latestQuery } from "#/web/api.ts"
import { HistoryChart } from "#/web/components/HistoryChart.tsx"
import { family, risk, riskLabel, marketCap } from "#/web/filters.ts"
import { formatDateTime, formatPrice, formatPercent, formatNumber, trendClass } from "#/web/format.ts"
import { toPoints } from "#/web/history.ts"
import { labels as l } from "#/web/labels.ts"
import { sourceParams } from "#/web/sources.ts"
import { getTable } from "#/web/tables/index.ts"

export const Route = createFileRoute("/$kind/$source/$externalId")({
	loader: async ({ context, params }) => {
		const history = await context.queryClient.ensureQueryData(historyQuery(params.source, params.externalId))
		if (!history) throw notFound()
		return history.name
	},
	head: ({ loaderData }) => ({ meta: [{ title: `${loaderData} · FundStats` }] }),
	component: Detail,
})

function Detail() {
	const { source, externalId } = Route.useParams()
	const { data: history } = useSuspenseQuery(historyQuery(source, externalId))
	const { data } = useSuspenseQuery(latestQuery(source))
	if (!history) throw notFound()
	const info = SOURCES[source]
	const row = data.rows.find((r) => r.externalId === externalId)
	const points = toPoints(info.kind, history.points)
	const currency = row?.currency ?? info.currency
	const config = getTable(source)
	const category = config.categories?.find((c) => c.value === row?.category)?.label ?? row?.category
	const level = row && risk(row)
	const cap = row && marketCap(row)
	const latest = history.points[0]
	return (
		<section className="detail">
			<Link className="return" to="/$kind/$source" params={sourceParams(source)} search={true}>
				<ArrowLeft />
				{l.back} {info.name}
			</Link>
			<h1>{history.name}</h1>
			<p className="facts">
				{[
					row?.symbol,
					category,
					row && family(row),
					level && `${riskLabel(level)} ${l.riskSuffix} (${level})`,
					cap != null ? `${l.cap} ${formatNumber(cap)} ${currency}` : null,
				]
					.filter(Boolean)
					.join(" · ")}
			</p>
			{!row && <p>{l.delisted}</p>}
			{latest && (
				<p className="latest">
					<strong>{latest.value === null ? l.unavailable : formatPrice(latest.value) + " " + currency}</strong>{" "}
					{latest.asOf ?? formatDateTime(latest.capturedAt)}
				</p>
			)}
			<HistoryChart key={source + externalId} points={points} kind={info.kind} currency={currency} />
			{row && (
				<>
					<h2>{l.returns}</h2>
					<dl>
						{config.columns
							.filter((c) => c.format === "percent" || c.format === "number")
							.map((c) => {
								const value = c.value(row)
								return (
									<div key={c.id}>
										<dt>{c.header}</dt>
										<dd className={trendClass(value)}>
											{value === null ? "–" : c.format === "percent" ? formatPercent(value) : formatNumber(value)}
										</dd>
									</div>
								)
							})}
					</dl>
					{config.categories && <p>{l.help.momentum}</p>}
				</>
			)}
			<p>
				{l.source} <a href={info.homepage}>{info.name}</a>
			</p>
		</section>
	)
}
