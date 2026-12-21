import type { InstrumentKind } from "@fundstats/shared/sources"

import "./history.css"
import { type PointerEvent, useState } from "react"

import { formatPrice } from "../format.ts"
import { chartSeries, clip, coveredRanges, pickRange, rangeWindow, type Point } from "../history.ts"
import { labels as l } from "../labels.ts"

const date = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "Europe/Warsaw",
})
const dateTime = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Europe/Warsaw",
})

export function HistoryChart({
	points,
	kind,
	currency,
}: {
	points: ReadonlyArray<Point>
	kind: InstrumentKind
	currency: string
}) {
	const [wanted, setWanted] = useState<string>()
	const [focus, setFocus] = useState<number>()
	if (points.length < 2) return <p>{points.length ? l.pending : l.noHistory}</p>
	const range = pickRange(points, wanted)
	const visible = clip(points, rangeWindow(range, points))
	const { plotted, low, high } = chartSeries(kind, visible)
	const first = plotted[0]!
	const last = plotted.at(-1)!
	const active = focus === undefined ? last : (plotted[focus] ?? last)
	const line = plotted.map((p) => `${p.breakBefore ? "M" : "L"}${p.x},${p.y}`).join(" ")
	const label = `${(kind === "fund" ? date : dateTime).format(active.t)} · ${formatPrice(active.v)} ${currency}`
	function inspect(event: PointerEvent<HTMLDivElement>) {
		const rect = event.currentTarget.getBoundingClientRect()
		const x = ((event.clientX - rect.left) / rect.width) * 100
		const nearest = plotted.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(plotted[best]!.x - x) ? i : best), 0)
		setFocus(nearest)
	}
	return (
		<figure className="history">
			<figcaption>
				<h2>{kind === "fund" ? l.unitHistory : l.priceHistory}</h2>
				<div className="ranges">
					{coveredRanges(points).map((r) => (
						<button
							type="button"
							key={r.id}
							aria-pressed={range === r.id}
							onClick={() => {
								setWanted(r.id)
								setFocus(undefined)
							}}
						>
							{r.label}
						</button>
					))}
				</div>
			</figcaption>
			<output>{label}</output>
			<div className="plot-area">
				<div className="scale">
					{(high === low ? [high] : [high, (high + low) / 2, low]).map((v) => (
						<span key={v}>{formatPrice(v)}</span>
					))}
				</div>
				<div
					className="plot"
					onPointerDown={inspect}
					onPointerMove={inspect}
					onPointerLeave={(event) => {
						if (event.pointerType === "mouse") setFocus(undefined)
					}}
				>
					<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
						<path className="guides" d={low === high ? "M0 50H100" : "M0 5H100M0 50H100M0 95H100"} />
						<path d={line} className="series" />
						<path className="cursor-line" d={`M${active.x} 0V100`} />
					</svg>
					{plotted.map((p, i) =>
						p.breakBefore && (plotted[i + 1]?.breakBefore ?? true) ? (
							<span className="dot" key={p.t} style={{ left: p.x + "%", top: p.y + "%" }} />
						) : null,
					)}
					<span className="dot current" style={{ left: active.x + "%", top: active.y + "%" }} />
					<input
						type="range"
						min={0}
						max={plotted.length - 1}
						aria-label={l.inspect}
						aria-valuetext={label}
						value={focus ?? plotted.length - 1}
						onChange={(event) => setFocus(event.target.valueAsNumber)}
					/>
					<div className="dates">
						<span>{date.format(first.t)}</span>
						<span>{date.format(last.t)}</span>
					</div>
				</div>
			</div>
		</figure>
	)
}
