import { Settings2, X } from "lucide-react"
import { Popover } from "radix-ui"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import { fields } from "../tables/types.ts"
import { Columns } from "./Columns.tsx"
import { type Controls, Choice, Segments } from "./Controls.tsx"
import { Order } from "./Order.tsx"
import { Tip } from "./Tip.tsx"

const tabs = ["columns", "order", "options"] as const
interface SettingsProps extends Controls {
	reset: () => void
}

export function Settings({ reset, ...props }: SettingsProps) {
	const { config, view, update } = props
	const { preferred, save } = useMode()
	const [tab, setTab] = useState("columns")
	const options = config.columns.filter((c) => view.output.columns.includes(c.id))
	return (
		<Popover.Root>
			<Popover.Trigger className="customize" aria-label={l.customize} title={l.customize}>
				<Settings2 />
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					align="end"
					sideOffset={8}
					collisionPadding={10}
					className="studio-pop workspace-panel"
					aria-label={l.settings}
				>
					<div className="between">
						<h2>{l.customize}</h2>
						<Popover.Close aria-label={l.close}>
							<X />
						</Popover.Close>
					</div>
					<Segments
						label={l.settings}
						items={tabs.map((value) => ({ value, label: l[value] }))}
						active={[tab]}
						change={setTab}
					/>
					{tab === "columns" ? (
						<Columns {...props} />
					) : tab === "order" ? (
						<>
							<Order {...props} />
							<label className="check">
								<input
									type="checkbox"
									checked={preferred.drag}
									onChange={(e) => {
										setPref("drag", e.target.checked)
										save({ ...preferred, drag: e.target.checked })
									}}
								/>
								{l.dragHeaders}
							</label>
						</>
					) : (
						<div className="workspace-options">
							<label className="check">
								<input
									type="checkbox"
									checked={view.output.chart}
									onChange={(e) => update({ chart: e.target.checked || undefined })}
								/>
								{l.chart}
							</label>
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
							<div className="check">{l.numbers}</div>
							<Choice
								label={l.numbers}
								value={view.output.numbers}
								items={[
									{ id: "list", header: l.numbersList },
									{ id: "overall", header: l.numbersOverall },
									{ id: "off", header: l.off },
								]}
								change={(id) => update({ numbers: id === "overall" || id === "off" ? id : undefined })}
							/>
						</div>
					)}
					<div className="between panel-footer">
						{tab === "columns" ? (
							<button
								type="button"
								className="link"
								onClick={() =>
									update({
										columns: fields(config)
											.map((c) => c.id)
											.join(","),
									})
								}
							>
								{l.showAll}
							</button>
						) : tab === "order" ? (
							<button type="button" className="link" onClick={() => update({ order: undefined })}>
								{l.defaultOrder}
							</button>
						) : (
							<Popover.Close className="link" onClick={reset}>
								{l.reset}
							</Popover.Close>
						)}
						<Popover.Close className="control primary">{l.done}</Popover.Close>
					</div>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
