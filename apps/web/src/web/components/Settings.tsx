import { X } from "lucide-react"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import type { ResolvedView, Rule, TableSearch } from "../search.ts"
import type { TableConfig } from "../tables/types.ts"
import { Tip } from "./Tip.tsx"

interface Props {
	config: TableConfig
	view: ResolvedView
	update: (search: TableSearch) => void
	close: () => void
	reset: () => void
}

export function Settings({ config, view, update, close, reset }: Props) {
	const [chosen, setChosen] = useState("period")
	const target = chosen !== view.period && view.output.columns.includes(chosen) ? chosen : "period"
	const column = config.columns.find((c) => c.id === (target === "period" ? view.period : target))!
	const rule = view.transforms.rules[target] ?? { kind: "off", value: 0 }
	const setRule = (next: Rule) => update({ rules: { ...view.transforms.rules, [target]: next } })
	const count = rule.kind === "top" || rule.kind === "bottom"
	const options = (
		<>
			<option value="period">{l.active}</option>
			{config.columns
				.filter((c) => c.id !== view.period && view.output.columns.includes(c.id))
				.map((c) => (
					<option key={c.id} value={c.id}>
						{c.header}
					</option>
				))}
		</>
	)
	function toggle(id: string) {
		const next = view.output.columns.includes(id)
			? view.output.columns.filter((k) => k !== id)
			: [...view.output.columns, id]
		const rules = { ...view.transforms.rules }
		delete rules[id]
		update({
			columns: next.join(","),
			rules,
			rank: view.transforms.rank === id ? undefined : (view.transforms.rank ?? undefined),
			...(id === view.transforms.sort.id ? { sort: view.period, dir: "desc" } : {}),
		})
	}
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
				<label>
					{l.target}
					<select value={target} onChange={(e) => setChosen(e.target.value)}>
						{options}
					</select>
				</label>
				<label>
					{l.rule}
					<select
						value={rule.kind}
						onChange={(e) => {
							const kind = e.target.value as Rule["kind"]
							setRule({
								kind,
								value: kind === "top" || kind === "bottom" ? 5 : kind === "move" ? config.defaultThreshold : 0,
							})
						}}
					>
						{Object.entries(l.rules)
							.filter(([id]) => id !== "move" || column.format === "percent")
							.map(([id, name]) => (
								<option key={id} value={id}>
									{name}
								</option>
							))}
					</select>
				</label>
				{rule.kind === "scale" ? (
					<small>{l.help.scale}</small>
				) : (
					rule.kind !== "off" && (
						<label>
							{count ? l.count : l.value + (column.format === "percent" ? " (%)" : "")}
							<input
								type="number"
								step={count ? 1 : "any"}
								min={count ? 1 : rule.kind === "move" ? 0 : undefined}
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
					)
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
				<legend>{l.columns}</legend>
				{config.columns.map((c) => (
					<div key={c.id} className="check">
						<label>
							<input
								type="checkbox"
								checked={view.output.columns.includes(c.id)}
								disabled={c.id === view.period}
								onChange={() => toggle(c.id)}
							/>
							{c.header}
						</label>
						{c.description && <Tip title={c.header} text={c.description} />}
					</div>
				))}
			</fieldset>
			<fieldset>
				<div className="check">
					{l.rank}
					<Tip title={l.rank} text={l.help.rank} />
				</div>
				<select
					aria-label={l.rank}
					value={view.transforms.rank ?? ""}
					onChange={(e) => update({ rank: e.target.value || undefined })}
				>
					<option value="">{l.off}</option>
					{options}
				</select>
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
