import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, GripVertical, Plus, X } from "lucide-react"
import { Popover } from "radix-ui"
import { type PointerEvent, useRef, useState } from "react"

import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { canHighlight, isCount, isFilter, isRank, type Step } from "../search.ts"
import { histogram, type shortlist } from "../shortlist.ts"
import { isSigned, type NumericColumn } from "../tables/types.ts"
import { type Controls, Popup } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

type Stage = ReturnType<typeof shortlist>["stages"][number]
type Kind = Step["kind"]

const names = { ...l.rules, min: l.min, max: l.max, first: l.first, last: l.last }
const group = (kind: Kind) => (isFilter(kind) ? l.filterStep : isRank(kind) ? l.rankStep : l.highlightStep)
const effect = (kind: Kind) => (isFilter(kind) ? l.passed : isRank(kind) ? l.kept : l.marked)
const unit = (stage: Stage) => (stage.column.format === "percent" && !isCount(stage.step.kind) ? "%" : "")
function stopsFor(column: NumericColumn, kind: Kind, stops: readonly number[]) {
	if (isCount(kind)) return [1, 5, 7, 10, 20, 50, 100]
	if (column.format === "cap") return [0, 1e8, 1e9, 1e10, 1e11, 1e12]
	if (column.format === "risk") return [1, 2, 3, 4, 5, 6, 7]
	if (column.id === "marketRank") return [1, 10, 25, 50, 100, 250, 500]
	if (column.format === "price") return [0, 1, 10, 100, 1000, 10000, 100000]
	return isFilter(kind) ? [-10, 0, 10, 20, 30, 40] : [...stops]
}

function pretty(n: number, stage: Stage) {
	return !isCount(stage.step.kind) && !isSigned(stage.column) && Math.abs(n) >= 1000 ? formatCap(n) : String(n)
}

export function Slider({
	stage,
	stops,
	change,
	simple = false,
}: {
	stage: Stage
	stops: readonly number[]
	change: (n: number) => void
	simple?: boolean
}) {
	const { column, step } = stage
	const points = stopsFor(column, step.kind, stops)
	const value = step.value
	if (!points.includes(value)) points.push(value)
	points.sort((a, b) => a - b)
	const index = points.indexOf(value)
	const bins = simple || isCount(step.kind) ? [] : histogram(stage, points)
	const peak = Math.max(1, ...bins.map((bin) => bin.total))
	const label = (n: number) => (step.kind === "move" && n === 0 ? l.off : pretty(n, stage))
	return (
		<div className="threshold">
			{bins.length > 0 && (
				<div className="bins" aria-hidden="true">
					{bins.map((bin) => (
						<i key={bin.bin} style={{ height: (bin.total / peak) * 100 + "%" }} data-lit={bin.matched > 0} />
					))}
				</div>
			)}
			<div className="track">
				<div aria-hidden="true" className="ticks">
					{points.map((n) => (
						<i key={n} data-lit={n <= value} />
					))}
				</div>
				<input
					type="range"
					min={0}
					max={points.length - 1}
					aria-label={simple ? l.moves : names[step.kind] + " · " + column.header}
					aria-valuetext={label(value) + (step.kind === "move" && !value ? "" : unit(stage))}
					value={index}
					style={{ backgroundSize: (index / (points.length - 1)) * 100 + "% 4px, 100% 4px" }}
					onChange={(e) => change(points[e.target.valueAsNumber]!)}
				/>
			</div>
			<div className="stops">
				{points.map((n) => (
					<button type="button" key={n} tabIndex={-1} aria-pressed={value === n} onClick={() => change(n)}>
						{label(n)}
					</button>
				))}
			</div>
		</div>
	)
}

function StepValue({ stage, change }: { stage: Stage; change: (n: number) => void }) {
	const [open, setOpen] = useState(false)
	const { step, column } = stage
	const count = isCount(step.kind)
	const suffix = unit(stage)
	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger aria-label={l.threshold + " · " + column.header}>
				{pretty(step.value, stage)}
				{suffix}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content className="studio-pop" sideOffset={6} collisionPadding={10} aria-label={l.threshold}>
					<form
						className="exact"
						onSubmit={(e) => {
							e.preventDefault()
							const n = Number(new FormData(e.currentTarget).get("value"))
							change(n)
							setOpen(false)
						}}
					>
						<label>
							{names[step.kind]} · {column.header} {suffix}
							<input
								type="number"
								name="value"
								required
								min={count ? 1 : step.kind === "move" ? 0 : undefined}
								max={count ? Number.MAX_SAFE_INTEGER : undefined}
								step={count ? 1 : "any"}
								defaultValue={step.value}
							/>
						</label>
						<button type="submit" className="control primary">
							{l.apply}
						</button>
					</form>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}

function Actions({ column, choose }: { column: NumericColumn; choose: (kind: Kind) => void }) {
	const groups: Kind[][] = [
		["min", "max"],
		["first", "last"],
		["above", ...(isSigned(column) ? ["move" as const] : []), "top", "bottom", "scale"],
	]
	return (
		<>
			{groups.map((items) => (
				<div className="step-menu" key={items[0]}>
					<strong>{group(items[0]!)}</strong>
					{items.map((kind) => (
						<Popover.Close asChild key={kind}>
							<button type="button" onClick={() => choose(kind)}>
								{names[kind]}
							</button>
						</Popover.Close>
					))}
				</div>
			))}
		</>
	)
}

const suggestions = ["min", "first", "above"] as const

export function Shortlist({ config, view, stages, update }: Controls & { stages: Stage[] }) {
	const { steps } = view.transforms
	const adding = useRef(false)
	const latest = useRef<HTMLButtonElement>(null)
	const [drag, setDrag] = useState<number | null>(null)
	const [over, setOver] = useState<number | null>(null)
	const dragged = useRef(false)
	function commit(next: Step[]) {
		update({
			steps: next,
			period: view.period,
			only: next.some(canHighlight) ? view.transforms.only || undefined : undefined,
		})
	}
	function move(from: number, to: number) {
		const next = [...steps]
		next.splice(to, 0, ...next.splice(from, 1))
		commit(next)
	}
	function change(index: number, step: Step) {
		const next = [...steps]
		next[index] = step
		commit(next)
	}
	function choose(index: number, kind: Kind, column: string) {
		const c = config.columns.find((x) => x.id === (column === "period" ? view.period : column))!
		const value = isCount(kind)
			? 5
			: c.format === "cap"
				? 1e8
				: c.format === "risk"
					? 3
					: isFilter(kind)
						? 10
						: config.defaultThreshold
		change(index, { kind, column, value })
	}
	function stepAt(e: PointerEvent) {
		const card = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-step]")
		return card ? Number(card.dataset.step) : null
	}
	const current = config.columns.find((c) => c.id === view.period)!
	const unused = suggestions.filter((kind) => !steps.some((step) => group(step.kind) === group(kind)))
	return (
		<div className="shortlist">
			<div className="step-title">
				<h2>{l.shortlist}</h2>
				<Tip title={l.shortlist} text={l.proHelp} />
				{stages.length > 0 && (
					<div className="progression">
						{stages[0]!.before} {config.categories ? l.funds : l.coins}
						{stages.map(({ step, count, id }) => (
							<span key={id}>
								<ChevronRight />
								{count} {effect(step.kind)}
							</span>
						))}
					</div>
				)}
				<Popup
					label={l.add}
					onCloseAutoFocus={(event) => {
						if (adding.current) {
							event.preventDefault()
							adding.current = false
							latest.current?.focus()
						}
					}}
					trigger={
						<button type="button" className="control primary">
							<Plus />
							{l.add}
						</button>
					}
				>
					<Actions
						column={current}
						choose={(kind) => {
							adding.current = true
							choose(steps.length, kind, "period")
						}}
					/>
				</Popup>
			</div>
			{!steps.length && <p className="no-steps">{l.none}</p>}
			<div className="strip" data-empty={!steps.length}>
				{stages.map((stage, i) => {
					const { step, column } = stage
					const set = (value: number) => change(i, { ...step, value })
					return (
						<div
							className="step"
							key={stage.id}
							data-mark={!isFilter(step.kind) && !isRank(step.kind)}
							data-step={i}
							data-moving={drag === i || undefined}
							data-over={(drag !== null && drag !== i && over === i) || undefined}
						>
							<div className="step-head">
								{steps.length > 1 && (
									<Popup
										label={l.reorder}
										trigger={
											<button
												type="button"
												className="grip"
												aria-label={l.reorder + " " + (i + 1)}
												title={l.reorderHint}
												onPointerDown={(e) => {
													if (e.button) return
													e.currentTarget.setPointerCapture(e.pointerId)
													dragged.current = false
													setDrag(i)
												}}
												onPointerMove={(e) => {
													if (drag === null) return
													const to = stepAt(e)
													if (to !== null && to !== i) dragged.current = true
													setOver(to)
												}}
												onPointerUp={(e) => {
													const to = stepAt(e)
													if (drag !== null && to !== null && to !== i) move(i, to)
													setDrag(null)
													setOver(null)
												}}
												onPointerCancel={() => {
													setDrag(null)
													setOver(null)
												}}
												onClick={(e) => {
													// A click ends every drag; only a plain click opens the menu.
													if (dragged.current) e.preventDefault()
													dragged.current = false
												}}
											>
												<GripVertical />
											</button>
										}
									>
										<Popover.Close asChild>
											<button type="button" disabled={!i} onClick={() => move(i, i - 1)}>
												{l.earlier}
												<ArrowUp />
											</button>
										</Popover.Close>
										<Popover.Close asChild>
											<button type="button" disabled={i === steps.length - 1} onClick={() => move(i, i + 1)}>
												{l.later}
												<ArrowDown />
											</button>
										</Popover.Close>
									</Popup>
								)}
								<Popup
									label={l.steps}
									trigger={
										<button type="button" className="step-kind">
											{group(step.kind)}
											<ChevronDown />
										</button>
									}
								>
									<Actions column={column} choose={(kind) => choose(i, kind, step.column)} />
								</Popup>
								<Popup
									label={l.chooseColumn}
									trigger={
										<button type="button" className="step-column" ref={i === steps.length - 1 ? latest : undefined}>
											{column.header}
											<ChevronDown />
										</button>
									}
								>
									<strong>{l.chooseColumn}</strong>
									{[{ id: "period", header: l.selection + " · " + current.header }, ...config.columns].map((c) => (
										<Popover.Close key={c.id} asChild>
											<button
												type="button"
												aria-pressed={step.column === c.id}
												onClick={() => {
													const next = c.id === "period" ? current : config.columns.find((k) => k.id === c.id)!
													if (
														(isSigned(next) === isSigned(column) && column.format === next.format) ||
														isCount(step.kind)
													)
														change(i, { ...step, column: c.id })
													else choose(i, step.kind === "move" && !isSigned(next) ? "above" : step.kind, c.id)
												}}
											>
												{c.header}
											</button>
										</Popover.Close>
									))}
								</Popup>
								<button
									type="button"
									aria-label={l.remove + " " + (i + 1)}
									onClick={() => commit(steps.filter((_, k) => k !== i))}
								>
									<X />
								</button>
							</div>
							<div className="step-body">
								<div className="reading">
									<span>
										{names[step.kind]}{" "}
										{step.kind !== "scale" && step.kind !== "off" && <StepValue stage={stage} change={set} />}
									</span>
									<small>
										{stage.count} {l.of} {stage.before} {effect(step.kind)}
									</small>
								</div>
								{step.kind === "scale" ? (
									<small className="scale-key">{l.help.scale}</small>
								) : (
									step.kind !== "off" && <Slider stage={stage} stops={config.stops} change={set} />
								)}
							</div>
						</div>
					)
				})}
				{unused.slice(0, Math.max(0, 3 - steps.length)).map((kind) => (
					<button type="button" className="suggestion" key={kind} onClick={() => choose(steps.length, kind, "period")}>
						<Plus />
						<strong>{group(kind)}</strong>
						<span>{l.suggestions[kind]}</span>
					</button>
				))}
			</div>
		</div>
	)
}
