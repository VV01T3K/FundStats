import { useSortable } from "@dnd-kit/react/sortable"
import { ChevronDown, GripVertical, X } from "lucide-react"
import { Popover } from "radix-ui"
import { useCallback, useEffect, useRef, useState } from "react"

import { labels as l } from "../labels.ts"
import { groups, makeStep, type Stage } from "../rules.ts"
import { canHighlight, isCount, isRank, type Step, type TableSearch } from "../search.ts"
import { isSigned } from "../tables/types.ts"
import { type Controls, Popup } from "./Controls.tsx"
import { Sortable } from "./Sortable.tsx"
import { stopsFor, Threshold } from "./Threshold.tsx"

type Kind = Step["kind"]

const names = { ...l.rules, range: l.within, first: l.first, last: l.last }
const groupOf = (kind: Kind) => groups[kind === "range" ? 0 : isRank(kind) ? 1 : 2]
const effect = (kind: Kind) => (kind === "range" ? l.passed : isRank(kind) ? l.kept : l.marked)

interface Card {
	id: number
	/** Open for exact values. */
	unlocked: boolean
}

interface CardProps {
	stage: Stage
	index: number
	steps: Step[]
	config: Controls["config"]
	/** The reader was sent here, so its measure takes the focus. */
	sought: boolean
	found: () => void
	/** Swaps the rule for one of another kind or measure, with a value that suits it. */
	choose: (kind: Kind, column: string) => void
	set: (step: Step) => void
	preview: (step?: Step) => void
	remove: () => void
	card: Card
	unlock: (open: boolean) => void
}

function RuleCard({
	stage,
	index,
	steps,
	config,
	sought,
	found,
	choose,
	set,
	preview,
	remove,
	card,
	unlock,
}: CardProps) {
	const { step, column } = stage
	const movable = steps.length > 1
	const { ref, handleRef, isDragging } = useSortable({ id: card.id, index, disabled: !movable })
	const measure = useRef<HTMLButtonElement>(null)
	useEffect(() => {
		if (!sought) return
		measure.current!.focus()
		found()
	}, [sought, found])
	const points = stopsFor(column, step.kind, config.stops)
	const { label } = groupOf(step.kind)
	/** Tells one card's buttons from another's. */
	const which = ` ${label} ${index + 1}`
	const first = points[0]!
	const last = points.at(-1)!
	function withValues(values: number[]): Step {
		const [low, high] = values as [number, number]
		if (step.kind !== "range") return { ...step, value: low }
		return {
			kind: "range",
			column: step.column,
			...(low !== first && { min: low }),
			...(high !== last && { max: high }),
		}
	}
	const note = `${stage.count} ${l.of} ${stage.before} ${effect(step.kind)}`
	return (
		// dnd-kit describes what it can drag. On a lone card without a handle that would be the whole card, as disabled.
		<li
			className="rule"
			ref={movable ? ref : undefined}
			data-mark={step.kind !== "range" && !isRank(step.kind)}
			data-dragging={isDragging}
		>
			<div className="step">
				<div className="step-head">
					{movable && (
						<button type="button" className="grip" ref={handleRef} aria-label={l.reorder + which} title={l.reorderHelp}>
							<GripVertical />
						</button>
					)}
					<Popup
						label={l.stepKind}
						trigger={
							<button type="button" className="step-kind">
								{label}
								<ChevronDown />
							</button>
						}
					>
						{groups.map(({ label: group, kinds }) => (
							<div className="step-menu" key={group}>
								<strong>{group}</strong>
								{kinds.map(
									(kind) =>
										(kind !== "move" || isSigned(column)) && (
											<Popover.Close asChild key={kind}>
												<button
													type="button"
													aria-pressed={kind === step.kind}
													onClick={() => choose(kind, step.column)}
												>
													{names[kind]}
												</button>
											</Popover.Close>
										),
								)}
							</div>
						))}
					</Popup>
					<Popup
						label={l.chooseColumn}
						trigger={
							<button type="button" className="step-column" ref={measure}>
								{column.header}
								<ChevronDown />
							</button>
						}
					>
						<strong>{l.chooseColumn}</strong>
						{config.columns.map((next) => (
							<Popover.Close key={next.id} asChild>
								<button
									type="button"
									aria-pressed={step.column === next.id}
									onClick={() => {
										const alike = isSigned(next) === isSigned(column) && column.format === next.format
										if (alike || isCount(step.kind)) set({ ...step, column: next.id })
										else choose(step.kind === "move" && !isSigned(next) ? "above" : step.kind, next.id)
									}}
								>
									{next.header}
								</button>
							</Popover.Close>
						))}
					</Popup>
				</div>
				{step.kind === "scale" || step.kind === "off" ? (
					<>
						<div className="reading">
							<span>{names[step.kind]}</span>
							<small>{note}</small>
						</div>
						{step.kind === "scale" && <small className="scale-key">{l.help.scale}</small>}
					</>
				) : (
					<Threshold
						// Another kind or measure starts out locked to its own stops.
						key={step.kind + step.column}
						bins
						stage={stage}
						values={step.kind === "range" ? [step.min ?? first, step.max ?? last] : [step.value]}
						points={points}
						label={step.kind !== "range" && <span>{names[step.kind]}</span>}
						name={(step.kind === "range" ? label : names[step.kind]) + " · " + column.header}
						note={note}
						revision={JSON.stringify(steps)}
						unlocked={card.unlocked}
						unlock={unlock}
						change={(values) => set(withValues(values))}
						preview={(values) => preview(values && withValues(values))}
					/>
				)}
				<button type="button" className="step-remove" aria-label={l.remove + which} onClick={remove}>
					<X />
				</button>
			</div>
		</li>
	)
}

const moved = <T,>(items: readonly T[], from: number, to: number) =>
	items.toSpliced(from, 1).toSpliced(to, 0, items[from]!)

export function Rules({
	config,
	view,
	stages,
	update,
	preview,
	sought,
	seek,
}: Controls & { stages: Stage[]; preview: (patch?: TableSearch) => void; sought: number | undefined }) {
	const { steps } = view.transforms
	// A view holds only the values, so two alike rules are told apart here. Every edit that moves a rule moves its card.
	const [known, setCards] = useState<Card[]>([])
	const unused = Math.max(-1, ...known.map((card) => card.id)) + 1
	const cards = steps.map((_, i) => known[i] ?? { id: unused + i, unlocked: false })
	const unlock = (index: number, unlocked: boolean) => setCards(cards.with(index, { ...cards[index]!, unlocked }))
	const found = useCallback(() => seek(undefined), [seek])
	const patch = (next: Step[]): TableSearch => ({
		steps: next,
		period: view.period,
		only: next.some(canHighlight) ? view.transforms.only || undefined : undefined,
	})
	const commit = (next: Step[]) => update(patch(next))
	const replaced = (index: number, step: Step) => steps.map((current, i) => (i === index ? step : current))
	return (
		<div className="rules">
			{stages.length > 0 ? (
				<Sortable
					from="handle"
					move={(from, to) => {
						setCards(moved(cards, from, to))
						commit(moved(steps, from, to))
					}}
				>
					<ol className="rule-list" data-rows={stages.length > 3}>
						{stages.map((stage, i) => (
							<RuleCard
								key={cards[i]!.id}
								stage={stage}
								index={i}
								steps={steps}
								config={config}
								sought={sought === i}
								found={found}
								choose={(kind, column) => {
									unlock(i, false)
									commit(replaced(i, makeStep(config, kind, column)))
								}}
								set={(step) => commit(replaced(i, step))}
								preview={(step) => preview(step && patch(replaced(i, step)))}
								remove={() => {
									setCards(cards.toSpliced(i, 1))
									commit(steps.toSpliced(i, 1))
								}}
								card={cards[i]!}
								unlock={(value) => unlock(i, value)}
							/>
						))}
					</ol>
				</Sortable>
			) : (
				<p className="no-steps">{l.noSteps}</p>
			)}
		</div>
	)
}
