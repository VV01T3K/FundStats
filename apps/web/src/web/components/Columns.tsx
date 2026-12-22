import { Check } from "lucide-react"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import { fields } from "../tables/types.ts"
import { type Controls, Segments } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

export function Columns({ config, view, update }: Controls) {
	const all = fields(config)
	const selected = view.output.columns
	const groups = {
		returns: all.filter((c) => c.format === "percent"),
		indicators: all.filter((c) => c.id === "mom" || c.id === "marketRank"),
		info: all.filter((c) => c.format !== "percent" && c.id !== "mom" && c.id !== "marketRank"),
	}
	const numbers = config.columns.filter((c) => selected.includes(c.id))
	const [group, setGroup] = useState<keyof typeof groups>("returns")
	function toggle(id: string) {
		const next = selected.includes(id) ? selected.filter((k) => k !== id) : [...selected, id]
		update({
			columns: next.join(","),
			rank: view.transforms.rank === id ? undefined : (view.transforms.rank ?? undefined),
			...(id === view.transforms.sort.id ? { sort: view.period, dir: "desc" } : {}),
		})
	}
	return (
		<div className="columns">
			<Segments
				label={l.columns}
				items={Object.keys(groups).map((value) => ({ value, label: l[value as keyof typeof groups] }))}
				active={[group]}
				change={(value) => setGroup(value as keyof typeof groups)}
			/>
			<div className="panel-list">
				{groups[group].map((c) => {
					// Simple is about one return period and a rule needs its values in sight, so those columns stay. A table also needs a number.
					const reason =
						!view.pro && c.id === view.period
							? l.periodColumn
							: view.pro && view.transforms.steps.some((step) => step.column === c.id)
								? l.ruleColumn
								: numbers.length === 1 && numbers[0]!.id === c.id
									? l.lastColumn
									: undefined
					return (
						<div key={c.id} className="check">
							{reason ? (
								<span className="kept">
									<Check />
									<span>
										{c.header}
										<small>{reason}</small>
									</span>
								</span>
							) : (
								<label>
									<input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
									{c.header}
								</label>
							)}
							{c.description && <Tip title={c.header} text={c.description} />}
						</div>
					)
				})}
			</div>
		</div>
	)
}
