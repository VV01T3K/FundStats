import { SOURCES } from "@fundstats/shared/sources"
import { ArrowDown, ArrowUp, GripVertical, Pencil } from "lucide-react"

import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { Popup } from "./Controls.tsx"
import { useReorder } from "./Order.tsx"

export function TabPicker() {
	const { preferred, saveTabs } = useMode()
	const { tabs } = preferred
	const order = tabs.map((tab) => tab.id)
	const { move, dragProps } = useReorder({
		order,
		locks: {},
		change: (next) => saveTabs(next.map((id) => tabs.find((tab) => tab.id === id)!)),
	})
	const shown = tabs.filter((tab) => tab.visible).length
	return (
		<Popup
			label={l.editTabs}
			trigger={
				<button type="button" className="edit-tabs" aria-label={l.editTabs} title={l.editTabs}>
					<Pencil />
					<span>{l.editTabs}</span>
				</button>
			}
		>
			<strong>{l.editTabs}</strong>
			<p className="order-hint">{l.tabsHint}</p>
			{tabs.map(({ id, visible }, i) => {
				const { name, icon } = SOURCES[id]
				const last = visible && shown === 1
				return (
					<div key={id} className="order-row" {...dragProps(id)}>
						<span>
							<GripVertical />
						</span>
						<label title={last ? l.lastTab : undefined}>
							<input
								type="checkbox"
								checked={visible}
								disabled={last}
								onChange={() => saveTabs(tabs.map((tab) => (tab.id === id ? { id, visible: !visible } : tab)))}
							/>
							<img src={icon} alt="" width={18} height={18} />
							{name}
						</label>
						<button
							type="button"
							disabled={!i}
							aria-label={l.moveUp + " · " + name}
							onClick={() => move(id, order[i - 1]!)}
						>
							<ArrowUp />
						</button>
						<button
							type="button"
							disabled={i === tabs.length - 1}
							aria-label={l.moveDown + " · " + name}
							onClick={() => move(id, order[i + 1]!)}
						>
							<ArrowDown />
						</button>
					</div>
				)
			})}
		</Popup>
	)
}
