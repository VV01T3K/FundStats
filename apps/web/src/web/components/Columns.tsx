import { labels as l } from "../labels.ts"
import { target, type TableSearch } from "../search.ts"
import { fields } from "../tables/types.ts"
import { type Controls } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

export function Columns({ config, view, update: apply, remember }: Controls) {
	function update(patch: TableSearch) {
		remember(patch)
		apply(patch)
	}
	const all = fields(config)
	const selected = view.output.columns
	const groups = [
		{ name: l.returns, items: all.filter((c) => c.format === "percent") },
		{ name: l.indicators, items: all.filter((c) => c.id === "mom" || c.id === "marketRank") },
		{ name: l.info, items: all.filter((c) => c.format !== "percent" && c.id !== "mom" && c.id !== "marketRank") },
	]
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
			<div className="between">
				<strong>{l.columns}</strong>
				<button className="link" type="button" onClick={() => update({ columns: all.map((c) => c.id).join(",") })}>
					{l.showAll}
				</button>
			</div>
			{groups.map((g) => (
				<div key={g.name}>
					<small>{g.name}</small>
					{g.items.map((c) => (
						<div key={c.id} className="check">
							<label>
								<input
									type="checkbox"
									checked={selected.includes(c.id)}
									disabled={
										c.id === view.period || view.transforms.steps.some((step) => target(step, view.period) === c.id)
									}
									title={l.fixed}
									onChange={() => toggle(c.id)}
								/>
								{c.header}
							</label>
							{c.description && <Tip title={c.header} text={c.description} />}
						</div>
					))}
				</div>
			))}
		</div>
	)
}
