import { useState } from "react"

import { labels as l } from "../labels.ts"
import { target } from "../search.ts"
import { fields } from "../tables/types.ts"
import { type Controls, Segments } from "./Controls.tsx"
import { usePage } from "./Order.tsx"
import { Tip } from "./Tip.tsx"

export function Columns({ config, view, update }: Controls) {
	const all = fields(config)
	const selected = view.output.columns
	const groups = {
		returns: all.filter((c) => c.format === "percent"),
		indicators: all.filter((c) => c.id === "mom" || c.id === "marketRank"),
		info: all.filter((c) => c.format !== "percent" && c.id !== "mom" && c.id !== "marketRank"),
	}
	const [group, setGroup] = useState<keyof typeof groups>("returns")
	const { items, pager, setPage } = usePage(groups[group])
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
				change={(value) => {
					setPage(0)
					setGroup(value as keyof typeof groups)
				}}
			/>
			{items.map((c) => {
				const fixed =
					c.id === view.period ||
					Object.hasOwn(view.output.locks, c.id) ||
					view.transforms.steps.some((step) => target(step, view.period) === c.id)
				return (
					<div key={c.id} className="check">
						<label title={fixed ? l.fixed : undefined}>
							<input type="checkbox" checked={selected.includes(c.id)} disabled={fixed} onChange={() => toggle(c.id)} />
							{c.header}
						</label>
						{c.description && <Tip title={c.header} text={c.description} />}
					</div>
				)
			})}
			{pager}
		</div>
	)
}
