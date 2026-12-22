import { useSortable } from "@dnd-kit/react/sortable"
import { ChevronDown, GripVertical, Plus, X } from "lucide-react"
import { Popover } from "radix-ui"
import { type Ref, useRef, useState } from "react"

import { labels as l } from "../labels.ts"
import type { Stage } from "../rules.ts"
import { canHighlight, isCount, isFilter, isRank, type Step, type TableSearch } from "../search.ts"
import { isSigned } from "../tables/types.ts"
import { type Controls, Popup } from "./Controls.tsx"
import { Sortable } from "./Sortable.tsx"
import { Threshold } from "./Threshold.tsx"
import { Tip } from "./Tip.tsx"

type Kind = Step["kind"]

const names = { ...l.rules, min: l.min, max: l.max, first: l.first, last: l.last }
const groups = [
	{ label: l.filterStep, kinds: ["min", "max"] },
	{ label: l.rankStep, kinds: ["first", "last"] },
	{ label: l.highlightStep, kinds: ["above", "move", "top", "bottom", "scale"] },
] as const
const groupOf = (kind: Kind) => groups[isFilter(kind) ? 0 : isRank(kind) ? 1 : 2]
const effect = (kind: Kind) => (isFilter(kind) ? l.passed : isRank(kind) ? l.kept : l.marked)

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
	focus: Ref<HTMLButtonElement> | undefined
	/** Swaps the rule for one of another kind or measure, with a value that suits it. */
	choose: (kind: Kind, column: string) => void
	set: (step: Step) => void
	preview: (step?: Step) => void
	remove: () => void
	card: Card
	unlock: (open: boolean) => void
}

function RuleCard({ stage, index, steps, config, focus, choose, set, preview, remove, card, unlock }: CardProps) {
	const { step, column } = stage
	const { ref, handleRef, isDragging } = useSortable({ id: card.id, index, disabled: steps.length < 2 })
	const note = `${stage.count} ${l.of} ${stage.before} ${effect(step.kind)}`
	return (
		<li className="rule" ref={ref} data-mark={!isFilter(step.kind) && !isRank(step.kind)} data-dragging={isDragging}>
			<div className="step">
				<div className="step-head">
					{steps.length > 1 && (
						<button type="button" className="grip" ref={handleRef} aria-label={l.reorder + " " + (index + 1)}>
							<GripVertical />
						</button>
					)}
					<Popup
						label={l.ruleKind}
						trigger={
							<button type="button" className="step-kind">
								{groupOf(step.kind).label}
								<ChevronDown />
							</button>
						}
					>
						{groups.map(({ label, kinds }) => (
							<div className="step-menu" key={label}>
								<strong>{label}</strong>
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
							<button type="button" className="step-column" ref={focus}>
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
						stops={config.stops}
						label={<span>{names[step.kind]}</span>}
						name={names[step.kind] + " · " + column.header}
						note={note}
						revision={JSON.stringify(steps)}
						unlocked={card.unlocked}
						unlock={unlock}
						change={(value) => set({ ...step, value })}
						preview={(value) => preview(value === undefined ? undefined : { ...step, value })}
					/>
				)}
				<button type="button" className="step-remove" aria-label={l.remove + " " + (index + 1)} onClick={remove}>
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
}: Controls & { stages: Stage[]; preview: (patch?: TableSearch) => void }) {
	const { steps } = view.transforms
	const added = useRef(false)
	// A view holds only the values, so two alike rules are told apart here. Every edit that moves a rule moves its card.
	const [known, setCards] = useState<Card[]>([])
	const unused = Math.max(-1, ...known.map((card) => card.id)) + 1
	const cards = steps.map((_, i) => known[i] ?? { id: unused + i, unlocked: false })
	const unlock = (index: number, unlocked: boolean) => setCards(cards.with(index, { ...cards[index]!, unlocked }))
	/** A rule just added gets the focus on its measure, the next thing to choose. */
	function newest(button: HTMLButtonElement | null) {
		if (!button || !added.current) return
		added.current = false
		button.focus()
	}
	const patch = (next: Step[]): TableSearch => ({
		steps: next,
		period: view.period,
		only: next.some(canHighlight) ? view.transforms.only || undefined : undefined,
	})
	const commit = (next: Step[]) => update(patch(next))
	const replaced = (index: number, step: Step) => steps.map((current, i) => (i === index ? step : current))
	function make(kind: Kind, column: string): Step {
		const { format } = config.columns.find((c) => c.id === column)!
		const value = isCount(kind)
			? 5
			: format === "cap"
				? 1e8
				: format === "risk"
					? 3
					: isFilter(kind)
						? 10
						: config.defaultThreshold
		return { kind, column, value }
	}
	return (
		<div className="rules">
			<div className="rules-title">
				<h2>{l.rulesTitle}</h2>
				<Tip title={l.rulesTitle} text={l.rulesHelp} />
				<div role="group" aria-label={l.add}>
					{groups.map(({ label, kinds }) => (
						<button
							type="button"
							className="control"
							key={label}
							aria-label={l.add + " · " + label}
							onClick={() => {
								added.current = true
								commit([...steps, make(kinds[0], view.period)])
							}}
						>
							<Plus />
							{label}
						</button>
					))}
				</div>
			</div>
			{stages.length > 0 && (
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
								focus={i === stages.length - 1 ? newest : undefined}
								choose={(kind, column) => {
									unlock(i, false)
									commit(replaced(i, make(kind, column)))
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
			)}
		</div>
	)
}
