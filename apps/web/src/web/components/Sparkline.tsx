import { trendClass } from "../format.ts"
import { labels as l } from "../labels.ts"

export function Sparkline({ values }: { values: readonly number[] | undefined }) {
	if (!values || values.length < 2)
		return (
			<span className="spark" title={l.insufficient}>
				–
			</span>
		)
	const low = Math.min(...values)
	const delta = Math.max(...values) - low
	const points = values
		.map((v, i) => [2 + (i * 68) / (values.length - 1), delta ? 24 - (22 * (v - low)) / delta : 13].join(","))
		.join(" ")
	return (
		<svg
			className={"spark " + trendClass(values[values.length - 1]! - values[0]!)}
			viewBox="0 0 72 26"
			role="img"
			aria-label={l.lastPrices}
		>
			<polyline
				points={points}
				stroke="currentColor"
				fill="none"
				strokeWidth="1.7"
				strokeLinejoin="round"
				strokeLinecap="round"
			/>
		</svg>
	)
}
