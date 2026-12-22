import { Lock, LockOpen } from "lucide"
import { Slider } from "radix-ui"
import { Fragment, type PointerEvent, type ReactNode, startTransition, useRef, useState } from "react"

import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { histogram, type Stage } from "../rules.ts"
import { isCount, type Step } from "../search.ts"
import { isSigned, type NumericColumn } from "../tables/types.ts"
import { MorphIcon } from "./MorphIcon.tsx"

/** The marks on the scale. A filter's scale ends where the measure does, or in a mark for "no limit". */
export function stopsFor(column: NumericColumn, kind: Step["kind"], stops: readonly number[]) {
	if (isCount(kind)) return [1, 5, 7, 10, 20, 50, 100]
	if (column.format === "risk") return [1, 2, 3, 4, 5, 6, 7]
	const open = kind === "range" ? [Infinity] : []
	if (column.format === "cap") return [0, 1e8, 1e9, 1e10, 1e11, 1e12, ...open]
	if (column.id === "marketRank") return [1, 10, 25, 50, 100, 250, 500, ...open]
	if (column.format === "price") return [0, 1, 10, 100, 1000, 10000, 100000, ...open]
	return kind === "range" ? [-Infinity, -10, 0, 10, 20, 30, 40, Infinity] : stops
}

/** Where a value sits on the scale: 1.5 is halfway between the second and third stop. */
function positionOf(points: readonly number[], n: number) {
	const upper = points.findIndex((point) => point >= n)
	if (upper === -1) return points.length - 1
	if (points[upper] === n || upper === 0) return upper
	const low = points[upper - 1]!
	// Past the last number there is no scale, only the side on which "no limit" lies.
	if (low === -Infinity) return 0.6
	if (points[upper] === Infinity) return upper - 0.6
	return upper - 1 + (n - low) / (points[upper]! - low)
}

/** The value at a position between two stops, rounded to what the measure can show. */
function between(points: readonly number[], position: number, end: number, home: number, { step, column }: Stage) {
	const low = Math.floor(position)
	if (low === position) return points[low]!
	if (!Number.isFinite(points[low]! + points[low + 1]!)) {
		// Between a mark and "no limit" an end opens outward, unless it came from a value in there and moves back in.
		const inward = home > low && home < low + 1 && (end ? position < home : position > home)
		return points[low + (inward ? 1 - end : end)]!
	}
	const n = points[low]! + (points[low + 1]! - points[low]!) * (position - low)
	if (isCount(step.kind) || column.format === "risk" || column.id === "marketRank") return Math.round(n)
	return isSigned(column) ? Math.round(n * 10) / 10 : Number(n.toPrecision(3))
}

/**
 * One value, or the two ends of a range, and the slider that sets them. A thumb follows the pointer, and its value is
 * always the nearest stop. Unlocked, the slider and the number fields accept any value.
 */
export function Threshold({
	stage,
	values: saved,
	points,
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
	values: readonly number[]
	points: readonly number[]
	label?: ReactNode
	name: string
	note: string
	bins: boolean
	change: (values: number[]) => void
	/** Shows values without saving them. Undefined goes back to the saved ones. */
	preview: (values: number[] | undefined) => void
	/** The saved controls. When they change during a drag, the drag is over. */
	revision: string
	/** Open for exact values. A value between two stops is open either way. */
	unlocked: boolean
	unlock: (open: boolean) => void
}) {
	const { column, step } = stage
	const last = points.length - 1
	const pointer = useRef<number>(undefined)
	const [held, setHeld] = useState<{ revision: string; from: readonly number[]; positions: number[] }>()
	const drag = held?.revision === revision ? held : undefined
	const [used, setUsed] = useState(false)
	const [typed, setTyped] = useState<{ end: number; text: string }>()
	const exact = unlocked || saved.some((n) => !points.includes(n))
	// While a drag previews its values, what it started from is still what an end that has not moved keeps.
	const start = drag?.from ?? saved
	const home = start.map((n) => positionOf(points, n))
	/** An end that has not moved keeps its value, which the scale may only show roughly. */
	const at = (position: number, end: number) =>
		position === home[end]
			? start[end]!
			: exact
				? between(points, position, end, home[end]!, stage)
				: points[Math.round(position)]!
	const positions = drag?.positions ?? home
	const values = drag ? positions.map(at) : saved
	const range = values.length > 1
	const [low, high] = range ? [positions[0]!, positions[1]!] : [0, positions[0]!]
	/** The lower end cannot sit on "no upper limit", nor the upper end on "no lower limit". */
	const reach = (next: readonly number[]) =>
		range
			? [
					Math.min(next[0]!, points[last] === Infinity ? Math.max(last - 1, home[0]!) : last),
					Math.max(next[1]!, points[0] === -Infinity ? Math.min(1, home[1]!) : 0),
				]
			: [...next]
	const unit = column.format === "percent" && !isCount(step.kind) ? "%" : ""
	const compact = !isCount(step.kind) && !isSigned(column)
	const show = (n: number) =>
		step.kind === "move" && !n ? l.off : (compact && Math.abs(n) >= 1000 ? formatCap(n) : n) + unit
	/** The ends of the scale stand for "no limit". */
	const limited = (n: number, end: number) => !range || n !== points[end ? last : 0]
	const [from, until] = values.map((n, end) => (limited(n, end) ? show(n) : undefined))
	const text = !range
		? from
		: from && until
			? from === until
				? from
				: from + " " + l.to + " " + until
			: from
				? l.min + " " + from
				: until
					? l.max + " " + until
					: l.anyValue
	const heights = bins && !isCount(step.kind) ? histogram(stage, points) : []
	const peak = Math.max(1, ...heights.map((bin) => bin.total))

	function slide(raw: number[]) {
		if (held && !drag) return
		const next = reach(raw)
		if (pointer.current !== undefined) {
			setHeld((current) => current && { ...current, positions: next })
			const moved = next.map(at)
			if (String(moved) !== String(values)) startTransition(() => preview(moved))
			return
		}
		// From the keyboard every press changes the value, even where one step rounds back to it.
		const end = next.findIndex((position, i) => position !== positions[i])
		if (end < 0) return
		let p = next[end]!
		const direction = Math.sign(p - positions[end]!)
		let n = at(p, end)
		while (n === values[end] && p > 0 && p < last) {
			p = Math.min(last, Math.max(0, p + direction * 0.02))
			n = at(reach(next.with(end, p))[end]!, end)
		}
		change(next.map((position, i) => (i === end ? n : at(position, i))))
	}
	function release(event: PointerEvent) {
		if (event.pointerId !== pointer.current) return
		pointer.current = undefined
		setHeld(undefined)
		if (drag && event.type === "pointerup" && String(values) !== String(drag.from)) change([...values])
		else preview(undefined)
	}
	/** Moves the end nearest to a mark, the same one a press on the track moves. */
	function pick(index: number) {
		const end = range && (index > high || Math.abs(index - high) < Math.abs(index - low)) ? 1 : 0
		change(
			reach(positions.with(end, index)).map((position, i) => (i === end ? points[Math.round(position)]! : values[i]!)),
		)
	}
	const ends = range ? [l.minimum, l.maximum] : [undefined]
	const titled = (end: number) => (ends[end] ? name + " · " + ends[end] : name)
	return (
		<>
			<div className="reading" data-range={range}>
				{label}
				<span className="value" data-wide={compact}>
					{exact ? (
						values.map((n, end) => (
							<Fragment key={ends[end] ?? name}>
								{end > 0 && <i>{l.to}</i>}
								<label>
									<input
										type="number"
										aria-label={l.exact + " · " + titled(end)}
										// Only when the reader has just unlocked it, not when a page opens with an exact value.
										autoFocus={unlocked && !end}
										required={!range}
										placeholder={l.any}
										min={
											isCount(step.kind)
												? 1
												: step.kind === "move"
													? 0
													: end && Number.isFinite(values[0])
														? values[0]
														: undefined
										}
										max={
											isCount(step.kind)
												? Number.MAX_SAFE_INTEGER
												: range && !end && Number.isFinite(values[1])
													? values[1]
													: undefined
										}
										step={isCount(step.kind) ? 1 : "any"}
										value={typed?.end === end ? typed.text : limited(n, end) ? n : ""}
										onFocus={() => unlock(true)}
										onBlur={() => setTyped(undefined)}
										onChange={(e) => {
											setTyped({ end, text: e.target.value })
											if (e.target.checkValidity())
												change(values.with(end, e.target.value ? e.target.valueAsNumber : points[end ? last : 0]!))
										}}
									/>
									{limited(n, end) && unit}
								</label>
							</Fragment>
						))
					) : (
						<b>{text}</b>
					)}
					<button
						type="button"
						aria-pressed={exact}
						aria-label={l.exact + " · " + name}
						title={exact ? l.snap : l.exact}
						onClick={() => {
							unlock(!exact)
							const nearest = positions.map((position) => points[Math.round(position)]!)
							if (exact && String(nearest) !== String(values)) change(nearest)
						}}
					>
						<MorphIcon icon={exact ? LockOpen : Lock} />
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
					value={positions}
					onPointerDown={(e) => {
						if (e.button || pointer.current !== undefined) return e.preventDefault()
						pointer.current = e.pointerId
						setUsed(true)
						if (exact) unlock(true)
						setHeld({ revision, from: saved, positions })
					}}
					onValueChange={slide}
					onPointerUp={release}
					onPointerCancel={release}
				>
					<Slider.Track className="slider-track">
						<Slider.Range className="slider-range" />
					</Slider.Track>
					<span aria-hidden="true" className="ticks">
						{points.map((n, i) => (
							<i key={n} data-lit={i >= low && i <= high} />
						))}
					</span>
					{values.map((n, end) => (
						<Slider.Thumb
							key={ends[end] ?? name}
							className="slider-thumb"
							aria-label={titled(end)}
							aria-valuetext={limited(n, end) ? show(n) : l.any}
						/>
					))}
				</Slider.Root>
				<div className="stops">
					{points.map((n, i) => (
						<button type="button" key={n} tabIndex={-1} aria-pressed={values.includes(n)} onClick={() => pick(i)}>
							{!Number.isFinite(n)
								? l.any
								: compact && n >= 1000
									? formatCap(n)
									: step.kind === "move" && !n
										? l.off
										: n}
						</button>
					))}
				</div>
			</div>
		</>
	)
}
