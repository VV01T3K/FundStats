import { useSortable } from "@dnd-kit/react/sortable"
import { LockKeyhole, LockKeyholeOpen } from "lucide"
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react"
import type { ReactNode } from "react"

import { labels as l } from "../labels.ts"
import { moveColumn } from "../order.ts"
import { fields } from "../tables/types.ts"
import type { Controls } from "./Controls.tsx"
import { MorphIcon } from "./MorphIcon.tsx"
import { Sortable } from "./Sortable.tsx"

/** Stays focusable at the end of the list, so moving a row there with the keyboard keeps the focus. */
export function MoveButton<Id extends string>({
	name,
	to,
	move,
	up = false,
}: {
	name: string
	to: Id | undefined
	move: (to: Id) => void
	up?: boolean
}) {
	const Icon = up ? ArrowUp : ArrowDown
	return (
		<button
			type="button"
			aria-disabled={!to}
			aria-label={(up ? l.moveUp : l.moveDown) + " · " + name}
			onClick={() => to && move(to)}
		>
			<Icon />
		</button>
	)
}

/** A row of a `Sortable` list. The grip is its keyboard handle; a pointer can drag the whole row. */
export function OrderRow({
	id,
	index,
	name,
	locked = false,
	children,
}: {
	id: string
	index: number
	name: string
	locked?: boolean
	children: ReactNode
}) {
	const { ref, handleRef, isDragging } = useSortable({ id, index, disabled: locked })
	return (
		<li ref={ref} className="order-row" data-dragging={isDragging}>
			<button type="button" className="grip" ref={handleRef} aria-label={l.drag + " · " + name} disabled={locked}>
				{!locked && <GripVertical />}
			</button>
			{children}
		</li>
	)
}

export function Order(props: Controls) {
	const { config, view, update } = props
	const { order, locks } = view.output
	const move = (from: string, to: string) => {
		const next = moveColumn(order, locks, from, to)
		if (next !== order) update({ order: next.join(",") })
	}
	const all = fields(config)
	const free = order.filter((id) => !Object.hasOwn(locks, id))
	return (
		<>
			<p className="order-hint">{l.orderHint}</p>
			<Sortable from="whole" move={(from, to) => move(order[from]!, order[to]!)}>
				<ol className="panel-list">
					{order.map((id, i) => {
						const name = all.find((c) => c.id === id)?.header ?? l.rank
						const index = free.indexOf(id)
						const locked = index < 0
						const up = free[index - 1],
							down = free[index + 1]
						return (
							<OrderRow key={id} id={id} index={i} name={name} locked={locked}>
								<span>{i + 1}</span>
								<strong>{name}</strong>
								<MoveButton name={name} to={locked ? undefined : up} move={(to) => move(id, to)} up />
								<MoveButton name={name} to={locked ? undefined : down} move={(to) => move(id, to)} />
								<button
									type="button"
									aria-pressed={locked}
									aria-label={(locked ? l.unlock : l.lock) + " · " + name}
									onClick={() => {
										const next = { ...locks }
										if (locked) delete next[id]
										else next[id] = i
										update({ order: order.join(","), locks: next })
									}}
								>
									<MorphIcon icon={locked ? LockKeyhole : LockKeyholeOpen} />
								</button>
							</OrderRow>
						)
					})}
				</ol>
			</Sortable>
		</>
	)
}
