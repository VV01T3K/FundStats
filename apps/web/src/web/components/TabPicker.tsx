import { SOURCES } from "@fundstats/shared/sources"
import { Pencil } from "lucide-react"

import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { moveColumn } from "../order.ts"
import { Popup } from "./Controls.tsx"
import { MoveButton, OrderRow } from "./Order.tsx"
import { Sortable } from "./Sortable.tsx"

export function TabPicker() {
	const { preferred, saveTabs } = useMode()
	const { tabs } = preferred
	const order = tabs.map((tab) => tab.id)
	const move = (from: string, to: string) =>
		saveTabs(moveColumn(order, {}, from, to).map((id) => tabs.find((tab) => tab.id === id)!))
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
			<Sortable from="whole" move={(from, to) => move(order[from]!, order[to]!)}>
				<ol>
					{tabs.map(({ id, visible }, i) => {
						const { name, icon } = SOURCES[id]
						const last = visible && shown === 1
						return (
							<OrderRow key={id} id={id} index={i} name={name}>
								<label>
									<input
										type="checkbox"
										checked={visible}
										disabled={last}
										onChange={() => saveTabs(tabs.map((tab) => (tab.id === id ? { id, visible: !visible } : tab)))}
									/>
									<img src={icon} alt="" width={18} height={18} />
									{name}
									{last && <small>{l.lastTab}</small>}
								</label>
								<MoveButton name={name} to={order[i - 1]} move={(to) => move(id, to)} up />
								<MoveButton name={name} to={order[i + 1]} move={(to) => move(id, to)} />
							</OrderRow>
						)
					})}
				</ol>
			</Sortable>
		</Popup>
	)
}
