import { X } from "lucide-react"

import { labels as l } from "../labels.ts"
import { Columns } from "./Columns.tsx"
import { type Controls, Choice, FacetPicker } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

export function Settings({ close, reset, ...props }: Controls & { close: () => void; reset: () => void }) {
	const { config, view, update } = props
	const options = [
		{ id: "period", header: l.active },
		...config.columns.filter((c) => c.id !== view.period && view.output.columns.includes(c.id)),
	]
	return (
		<aside
			id="settings"
			aria-label={l.settings}
			onKeyDown={(e) => {
				if (e.key === "Escape" && !e.defaultPrevented && e.currentTarget.contains(e.target as Node)) close()
			}}
		>
			<div className="between">
				<h2>{l.settings}</h2>
				<button type="button" aria-label={l.close} onClick={close}>
					<X />
				</button>
			</div>
			{!view.pro && config.categories && (
				<fieldset>
					<FacetPicker {...props} facet="family" />
				</fieldset>
			)}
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
