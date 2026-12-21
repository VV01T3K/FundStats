import { formatPercent } from "../format.ts"
import { labels as l } from "../labels.ts"

export function Distribution({ values, period }: { values: number[]; period: string }) {
	const min = values[0]
	const max = values.at(-1)
	if (min === undefined || max === undefined) return <p>{l.noValues}</p>
	const count = min === max ? 1 : Math.min(10, Math.ceil(Math.sqrt(values.length)))
	const step = (max - min) / count
	const bins = Array.from({ length: count }, (_, i) => ({ start: min + i * step, count: 0 }))
	for (const value of values) bins[step ? Math.min(count - 1, Math.floor((value - min) / step)) : 0]!.count++
	const peak = Math.max(...bins.map((b) => b.count))
	return (
		<figure className="distribution">
			<figcaption>
				{l.chart} · {period}
			</figcaption>
			<div>
				{bins.map((b) => (
					<div key={b.start} title={formatPercent(b.start) + " – " + formatPercent(b.start + step)}>
						<strong>{b.count}</strong>
						<i style={{ height: (75 * b.count) / peak + "%" }} />
					</div>
				))}
			</div>
			<div className="between">
				<small>{formatPercent(min)}</small>
				{min !== max && <small>{formatPercent(max)}</small>}
			</div>
		</figure>
	)
}
