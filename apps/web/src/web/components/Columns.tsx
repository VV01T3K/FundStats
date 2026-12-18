import { labels as l } from "../labels.ts"
import type { TableSearch } from "../search.ts"
import { fields } from "../tables/types.ts"
import { type Controls, Segments } from "./Controls.tsx"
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
									disabled={c.id === view.period}
									onChange={() => toggle(c.id)}
								/>
								{c.header}
							</label>
							{c.description && <Tip title={c.header} text={c.description} />}
						</div>
					))}
				</div>
			))}
			<div className="check">
				<label>
					<input type="checkbox" checked={view.output.spark} onChange={(e) => update({ spark: e.target.checked })} />
					{l.spark}
				</label>
			</div>
			<small>{l.density}</small>
			<Segments
				label={l.density}
				active={[view.output.compact ? "compact" : "comfy"]}
				items={[
					{ value: "comfy", label: l.comfy },
					{ value: "compact", label: l.compact },
				]}
				change={(value) => update({ compact: value === "compact" })}
			/>
			<small>{l.width}</small>
			<Segments
				label={l.width}
				active={[view.output.wide ? "edge" : "floating"]}
				items={[
					{ value: "floating", label: l.floating },
					{ value: "edge", label: l.edge },
				]}
				change={(value) => update({ wide: value === "edge" })}
			/>
		</div>
	)
}
