import { Settings2, X } from "lucide-react"
import { Popover } from "radix-ui"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import { fields } from "../tables/types.ts"
import { Columns } from "./Columns.tsx"
import { type Controls, Choice, FacetPicker, Segments } from "./Controls.tsx"
import { Order } from "./Order.tsx"
import { Tip } from "./Tip.tsx"

const tabs = ["columns", "order", "options"] as const
export interface SettingsProps extends Controls {
	reset: () => void
}

/** `pinned` is the icon button in the scroll controls, which opens beside them. */
export function Settings({
	reset,
	pinned = false,
	onOpenChange,
	...props
}: SettingsProps & { pinned?: boolean; onOpenChange?: (open: boolean) => void }) {
	const { config, view, update } = props
	const { preferred, save } = useMode()
	const [tab, setTab] = useState("columns")
	const options = config.columns.filter((c) => view.output.columns.includes(c.id))
	return (
		<Popover.Root onOpenChange={onOpenChange}>
			<Popover.Trigger asChild>
				<button
					type="button"
					className={pinned ? undefined : "control customize"}
					aria-label={l.customize}
					title={pinned ? l.customize : undefined}
				>
					<Settings2 />
					{!pinned && <span>{l.customize}</span>}
				</button>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					side={pinned ? "left" : "bottom"}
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
						<Order {...props} />
					) : (
						<div className="workspace-options">
							<label className="check">
								<input
									type="checkbox"
									checked={preferred.drag}
									onChange={(e) => {
										setPref("drag", e.target.checked)
										save({ ...preferred, drag: e.target.checked })
									}}
								/>
								{l.drag}
							</label>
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
							{config.categories && !view.output.columns.includes("family") && (
								<FacetPicker {...props} facet="family" />
							)}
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
