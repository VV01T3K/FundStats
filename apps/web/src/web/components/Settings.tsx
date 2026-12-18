import { X } from "lucide-react"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import type { Rule } from "../search.ts"
import { Columns } from "./Columns.tsx"
import { type Controls, Choice, FacetList, FacetPicker, MarketFloor, ThresholdSlider } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

export function Settings({
	close,
	reset,
	changePeriod,
	...props
}: Controls & { close: () => void; reset: () => void; changePeriod: (id: string) => void }) {
	const { config, view, update } = props
	const [chosen, setChosen] = useState("period")
	const target = chosen !== view.period && view.output.columns.includes(chosen) ? chosen : "period"
	const column = config.columns.find((c) => c.id === (target === "period" ? view.period : target))!
	const rule = view.transforms.rules[target] ?? { kind: "off", value: 0 }
	const setRule = (next: Rule) => update({ rules: { ...view.transforms.rules, [target]: next } })
	const count = rule.kind === "top" || rule.kind === "bottom"
	const percentage = column.format === "percent" || column.id === "mom"
	const options = [
		{ id: "period", header: l.active },
		...config.columns.filter((c) => c.id !== view.period && view.output.columns.includes(c.id)),
	]
	return (
		<aside id="settings" aria-label={l.settings}>
			<div className="between">
				<h2>{l.settings}</h2>
				<button type="button" aria-label={l.close} onClick={close}>
					<X />
				</button>
			</div>
			<fieldset>
				<legend>{l.highlight}</legend>
				<div className="choice-row">
					{l.highlightReads}
					<Choice
						label={l.highlightReads}
						items={config.columns.filter((c) => c.format === "percent")}
						value={view.period}
						change={changePeriod}
					/>
				</div>
				<div className="choice-row">
					{l.target}
					<Choice label={l.target} value={target} change={setChosen} items={options} />
				</div>
				<div className="choice-row">
					{l.rule}
					<Choice
						label={l.rule}
						value={rule.kind}
						items={Object.entries(l.rules)
							.filter(([id]) => id !== "move" || percentage)
							.map(([id, header]) => ({ id, header }))}
						change={(id) => {
							const kind = id as Rule["kind"]
							setRule({
								kind,
								value:
									kind === "top" || kind === "bottom" ? 5 : percentage && kind !== "off" ? config.defaultThreshold : 0,
							})
						}}
					/>
				</div>
				{rule.kind === "scale" ? (
					<small>{l.help.scale}</small>
				) : percentage && !count ? (
					<ThresholdSlider {...props} target={target} />
				) : null}
				{(count || (!percentage && rule.kind === "above")) && (
					<label>
						{count ? l.count : l.value}
						<input
							type="number"
							step={count ? 1 : "any"}
							min={count ? 1 : undefined}
							key={target + rule.kind}
							defaultValue={rule.value}
							onChange={(e) => {
								if (e.target.validity.valid && Number.isFinite(e.target.valueAsNumber))
									setRule({ ...rule, value: e.target.valueAsNumber })
							}}
							onBlur={(e) => {
								e.target.value = String(rule.value)
							}}
						/>
					</label>
				)}
				<div className="check">
					<label>
						<input
							type="checkbox"
							checked={view.transforms.only}
							onChange={(e) => update({ only: e.target.checked || undefined })}
						/>
						{l.only}
					</label>
				</div>
			</fieldset>
			<fieldset>
				<legend>{l.filters}</legend>
				{config.categories ? (
					<>
						<div className="check">
							{l.risk}
							<Tip title={l.risk} text={l.help.risk} />
						</div>
						<FacetList {...props} facet="risk" />
						<FacetPicker {...props} facet="family" />
					</>
				) : (
					<MarketFloor {...props} />
				)}
			</fieldset>
			<fieldset>
				<div className="check">
					{l.rank}
					<Tip title={l.rank} text={l.help.rank} />
				</div>
				<Choice
					label={l.rank}
					value={view.transforms.rank ?? ""}
					items={[{ id: "", header: l.off }, ...options]}
					change={(rank) => update({ rank: rank || undefined })}
				/>
				<div className="check">
					<label>
						<input
							type="checkbox"
							checked={view.output.chart}
							onChange={(e) => update({ chart: e.target.checked || undefined })}
						/>
						{l.chart}
					</label>
				</div>
			</fieldset>
			<fieldset>
				<Columns {...props} />
			</fieldset>
			<div className="between">
				<button type="button" className="link" onClick={reset}>
					{l.reset}
				</button>
				<button type="button" className="control primary" onClick={close}>
					{l.done}
				</button>
			</div>
		</aside>
	)
}
