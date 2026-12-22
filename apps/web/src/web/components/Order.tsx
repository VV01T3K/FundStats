import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, GripVertical, LockKeyhole, LockKeyholeOpen } from "lucide-react"
import { useEffect, useState, type DragEvent, type PointerEvent } from "react"

import { labels as l } from "../labels.ts"
import { moveColumn, type Locks } from "../order.ts"
import { fields } from "../tables/types.ts"
import type { Controls } from "./Controls.tsx"

/** Dragging for a list of ids. Locked ids keep their place. */
export function useReorder<Id extends string>({
	order,
	locks,
	change,
}: {
	order: Id[]
	locks: Locks
	change: (order: Id[]) => void
}) {
	const [drag, setDrag] = useState<string>()
	const [over, setOver] = useState<string>()
	function finish() {
		setDrag(undefined)
		setOver(undefined)
	}
	function touchTarget(e: PointerEvent) {
		return document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-order-id][draggable="true"]')
			?.dataset.orderId
	}
	function move(from: string, to: string) {
		const next = moveColumn(order, locks, from, to)
		if (next !== order) change(next)
	}
	function dragProps(id: string) {
		if (Object.hasOwn(locks, id)) return { draggable: false }
		return {
			draggable: true,
			"data-order-id": id,
			"data-over": (over === id && drag !== id) || undefined,
			onPointerMove: (e: PointerEvent) => {
				if (e.pointerType === "mouse" || !e.isPrimary || !e.buttons) return
				// React also bubbles events here from the column menu, which opens in a portal.
				if (!e.currentTarget.contains(e.target as Node)) return
				const to = touchTarget(e)
				if (to !== id) {
					e.currentTarget.setPointerCapture(e.pointerId)
					setDrag(id)
				}
				setOver(to)
			},
			onPointerUp: (e: PointerEvent) => {
				if (e.pointerType === "mouse" || !e.isPrimary) return
				const to = touchTarget(e)
				if (to && drag) move(drag, to)
				finish()
			},
			onPointerCancel: (e: PointerEvent) => {
				if (e.pointerType !== "mouse") finish()
			},
			"data-moving": drag === id || undefined,
			onDragStart: (e: DragEvent) => {
				e.dataTransfer.effectAllowed = "move"
				e.dataTransfer.setData("text/plain", id)
				setDrag(id)
			},
			onDragOver: (e: DragEvent) => {
				if (drag) {
					e.preventDefault()
					setOver(id)
				}
			},
			onDrop: (e: DragEvent) => {
				e.preventDefault()
				if (drag) move(drag, id)
				finish()
			},
			onDragEnd: finish,
		}
	}
	return { move, dragProps }
}

/** Dragging for the columns of a view. */
export const useColumnOrder = ({ view, update }: Controls) =>
	useReorder({ ...view.output, change: (order) => update({ order: order.join(",") }) })

export function usePage<T>(items: readonly T[]) {
	const [page, setPage] = useState(0)
	const [size, setSize] = useState(5)
	useEffect(() => {
		function resize() {
			setSize(Math.max(1, Math.min(6, Math.floor((window.innerHeight - 306) / 51))))
		}
		resize()
		window.addEventListener("resize", resize)
		return () => window.removeEventListener("resize", resize)
	}, [])
	const pages = Math.ceil(items.length / size)
	const current = Math.max(0, Math.min(page, pages - 1))
	const start = current * size
	const pager = pages > 1 && (
		<div className="settings-pages">
			<button type="button" aria-label={l.previous} disabled={!current} onClick={() => setPage(current - 1)}>
				<ChevronLeft />
			</button>
			<span aria-live="polite">
				{current + 1} {l.of} {pages}
			</span>
			<button type="button" aria-label={l.next} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
				<ChevronRight />
			</button>
		</div>
	)
	return { items: items.slice(start, start + size), start, pager, setPage, size }
}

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

export function Order(props: Controls) {
	const { config, view, update } = props
	const { order, locks } = view.output
	const { items, start, pager, setPage, size } = usePage(order)
	const { move, dragProps } = useColumnOrder(props)
	const all = fields(config)
	const free = order.filter((id) => !Object.hasOwn(locks, id))
	return (
		<>
			<p className="order-hint">{l.orderHint}</p>
			{items.map((id, i) => {
				const name = all.find((c) => c.id === id)?.header ?? l.rank
				const index = free.indexOf(id)
				const locked = index < 0
				const up = free[index - 1],
					down = free[index + 1]
				function shift(to: string) {
					setPage(Math.floor(order.indexOf(to) / size))
					move(id, to)
				}
				return (
					<div key={id} className="order-row" {...dragProps(id)}>
						<span>{start + i + 1}</span>
						<span>{!locked && <GripVertical />}</span>
						<strong>{name}</strong>
						<MoveButton name={name} to={locked ? undefined : up} move={shift} up />
						<MoveButton name={name} to={locked ? undefined : down} move={shift} />
						<button
							type="button"
							aria-pressed={locked}
							aria-label={(locked ? l.unlock : l.lock) + " · " + name}
							onClick={() => {
								const next = { ...locks }
								if (locked) delete next[id]
								else next[id] = start + i
								update({ order: order.join(","), locks: next })
							}}
						>
							{locked ? <LockKeyhole /> : <LockKeyholeOpen />}
						</button>
					</div>
				)
			})}
			{pager}
		</>
	)
}
