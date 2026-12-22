import { Lock, LockOpen } from "lucide-react"
import { Slider } from "radix-ui"
import { type PointerEvent, type ReactNode, startTransition, useRef, useState } from "react"

import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { histogram, type Stage } from "../rules.ts"
import { isCount, isFilter, type Step } from "../search.ts"
import { isSigned, type NumericColumn } from "../tables/types.ts"

function stopsFor(column: NumericColumn, kind: Step["kind"], stops: readonly number[]) {
	if (isCount(kind)) return [1, 5, 7, 10, 20, 50, 100]
	if (column.format === "cap") return [0, 1e8, 1e9, 1e10, 1e11, 1e12]
	if (column.format === "risk") return [1, 2, 3, 4, 5, 6, 7]
	if (column.id === "marketRank") return [1, 10, 25, 50, 100, 250, 500]
	if (column.format === "price") return [0, 1, 10, 100, 1000, 10000, 100000]
	return isFilter(kind) ? [-10, 0, 10, 20, 30, 40] : stops
}

/** Where a value sits on the scale: 1.5 is halfway between the second and third stop. */
function positionOf(points: readonly number[], n: number) {
	const upper = points.findIndex((point) => point >= n)
	if (upper === -1) return points.length - 1
	if (upper === 0) return 0
	const low = points[upper - 1]!
	return upper - 1 + (n - low) / (points[upper]! - low)
}

/** The value at a position between two stops, rounded to what the measure can show. */
function between(points: readonly number[], position: number, { step, column }: Stage) {
	const low = Math.floor(position)
	if (low === position) return points[low]!
	const n = points[low]! + (points[low + 1]! - points[low]!) * (position - low)
	if (isCount(step.kind) || column.format === "risk" || column.id === "marketRank") return Math.round(n)
	return isSigned(column) ? Math.round(n * 10) / 10 : Number(n.toPrecision(3))
}

/**
 * A value and its slider. The thumb follows the pointer, and the value is always the nearest stop.
 * Unlocked, the slider and the number field accept any value.
 */
export function Threshold({
	stage,
	stops,
	label,
	name,
	note,
	bins,
	change,
	preview,
	revision,
	unlocked,
	unlock,
}: {
	stage: Stage
	stops: readonly number[]
	label: ReactNode
	name: string
	note: string
	bins: boolean
	change: (n: number) => void
	/** Shows a value without saving it. Undefined goes back to the saved one. */
	preview: (n: number | undefined) => void
	/** The saved controls. When they change during a drag, the drag is over. */
	revision: string
	/** Open for exact values. A value between two stops is open either way. */
	unlocked: boolean
	unlock: (open: boolean) => void
}) {
	const { column, step } = stage
	const points = stopsFor(column, step.kind, stops)
	const last = points.length - 1
	const pointer = useRef<number>(undefined)
	const [held, setHeld] = useState<{ revision: string; from: number; position: number }>()
	const drag = held?.revision === revision ? held : undefined
	const [used, setUsed] = useState(false)
	const [typed, setTyped] = useState<string>()
	const exact = unlocked || !points.includes(step.value)
	const at = (position: number) => (exact ? between(points, position, stage) : points[Math.round(position)]!)
	const value = drag ? at(drag.position) : step.value
	const position = drag?.position ?? positionOf(points, value)
	const unit = column.format === "percent" && !isCount(step.kind) ? "%" : ""
	const compact = !isCount(step.kind) && !isSigned(column)
	const show = (n: number) =>
		step.kind === "move" && !n ? l.off : (compact && Math.abs(n) >= 1000 ? formatCap(n) : n) + unit
	const heights = bins && !isCount(step.kind) ? histogram(stage, points) : []
	const peak = Math.max(1, ...heights.map((bin) => bin.total))

	function slide(next: number) {
		if (held && !drag) return
		if (pointer.current !== undefined) {
			setHeld((current) => current && { ...current, position: next })
			const n = at(next)
			if (n !== value) startTransition(() => preview(n))
			return
		}
		// From the keyboard every press changes the value, even where one step rounds back to it.
		let n = at(next)
		for (let p = next; n === value && p > 0 && p < last; n = at(p))
			p = Math.min(last, Math.max(0, p + Math.sign(next - position) * 0.02))
		change(n)
	}
	function release(event: PointerEvent) {
		if (event.pointerId !== pointer.current) return
		pointer.current = undefined
		setHeld(undefined)
		if (drag && event.type === "pointerup" && value !== drag.from) change(value)
		else preview(undefined)
	}
	return (
		<>
			<div className="reading">
				{label}
				<span className="value" data-wide={compact}>
					{exact ? (
						<label>
							<input
								type="number"
								aria-label={l.exact + " · " + name}
								// Only when the reader has just unlocked it, not when a page opens with an exact value.
								autoFocus={unlocked}
								required
								min={isCount(step.kind) ? 1 : step.kind === "move" ? 0 : undefined}
								max={isCount(step.kind) ? Number.MAX_SAFE_INTEGER : undefined}
								step={isCount(step.kind) ? 1 : "any"}
								value={typed ?? value}
								onFocus={() => unlock(true)}
								onBlur={() => setTyped(undefined)}
								onChange={(e) => {
									setTyped(e.target.value)
									if (e.target.checkValidity()) change(e.target.valueAsNumber)
								}}
							/>
							{unit}
						</label>
					) : (
						<b>{show(value)}</b>
					)}
					<button
						type="button"
						aria-pressed={exact}
						aria-label={l.exact + " · " + name}
						title={exact ? l.snap : l.exact}
						onClick={() => {
							unlock(!exact)
							const nearest = points[Math.round(position)]!
							if (exact && nearest !== value) change(nearest)
						}}
					>
						{exact ? <LockOpen /> : <Lock />}
					</button>
				</span>
				<small>{note}</small>
			</div>
			<div className="threshold">
				{heights.length > 0 && (
					<div className="bins" aria-hidden="true">
						{heights.map((bin) => (
							<i key={bin.bin} style={{ height: (bin.total / peak) * 100 + "%" }} data-lit={bin.matched > 0} />
						))}
					</div>
				)}
				<Slider.Root
					className="slider"
					data-held={held ? true : used ? false : undefined}
					max={last}
					step={held ? 0.001 : exact ? 0.02 : 1}
					value={[position]}
					onPointerDown={(e) => {
						if (e.button || pointer.current !== undefined) return e.preventDefault()
						pointer.current = e.pointerId
						setUsed(true)
						if (exact) unlock(true)
						setHeld({ revision, from: step.value, position })
					}}
					onValueChange={([next]) => slide(next!)}
					onPointerUp={release}
					onPointerCancel={release}
				>
					<Slider.Track className="slider-track">
						<Slider.Range className="slider-range" />
					</Slider.Track>
					<span aria-hidden="true" className="ticks">
						{points.map((n, i) => (
							<i key={n} data-lit={i <= position} />
						))}
					</span>
					<Slider.Thumb className="slider-thumb" aria-label={name} aria-valuetext={show(value)} />
				</Slider.Root>
				<div className="stops">
					{points.map((n) => (
						<button type="button" key={n} tabIndex={-1} aria-pressed={value === n} onClick={() => change(n)}>
							{compact && n >= 1000 ? formatCap(n) : step.kind === "move" && !n ? l.off : n}
						</button>
					))}
				</div>
			</div>
		</>
	)
}
