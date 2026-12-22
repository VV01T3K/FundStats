import { SOURCES } from "@fundstats/shared/sources"
import {
	ArrowDown,
	ArrowDownWideNarrow,
	ArrowUp,
	ArrowUpNarrowWide,
	Check,
	ChevronDown,
	Funnel,
	Highlighter,
	ListOrdered,
} from "lucide-react"
import { Popover, Slider } from "radix-ui"
import { useRef, useState } from "react"

import { roundedChange } from "../format.ts"
import { labels as l } from "../labels.ts"
import { groups, makeStep } from "../rules.ts"
import type { Bounds, ResolvedView } from "../search.ts"
import { isSigned, type Field, type NumericColumn } from "../tables/types.ts"
import { activeFilters } from "./ActiveFilters.tsx"
import { type Controls, FacetList } from "./Controls.tsx"

function Range({
	column,
	rows,
	bounds,
	preview,
	change,
	unit,
}: Pick<Controls, "rows"> & {
	column: NumericColumn
	bounds: Bounds
	preview: (bounds: Bounds) => void
	change: (bounds: Bounds) => void
	unit: string
}) {
	const values = rows
		.map(column.value)
		.filter((n): n is number => n !== null && Number.isFinite(n))
		.map((n) => (isSigned(column) || column.id === "rank" ? roundedChange(n) : n))
	const min = Math.min(...values),
		max = Math.max(...values)
	const bins = Array<number>(28).fill(0)
	const span = max - min
	for (const n of values) {
		const i = span ? Math.min(bins.length - 1, Math.floor(((n - min) / span) * bins.length)) : 0
		bins[i] = bins[i]! + 1
	}
	const peak = Math.max(1, ...bins)
	const step =
		column.id === "marketRank"
			? 1
			: isSigned(column) || column.id === "rank"
				? 0.01
				: 10 ** Math.floor(Math.log10(span / 1000))
	const left = Math.max(min, Math.min(max, bounds.min ?? min))
	const right = Math.min(max, Math.max(left, bounds.max ?? max))
	const picked = ([low, high]: number[]) => ({ ...(low !== min && { min: low }), ...(high !== max && { max: high }) })
	return (
		<div className="range-editor">
			<strong>{column.format === "percent" ? l.applyRange : l.range}</strong>
			{span > 0 && (
				<>
					<div className="bins" aria-hidden="true">
						{bins.map((n, i) => (
							<i
								key={min + (span * i) / bins.length}
								style={{ height: (n / peak) * 100 + "%" }}
								data-lit={min + (span * (i + 1)) / bins.length >= left && min + (span * i) / bins.length <= right}
							/>
						))}
					</div>
					<Slider.Root
						className="slider"
						min={min}
						max={max}
						step={step}
						value={[left, right]}
						onValueChange={(values) => preview(picked(values))}
						onValueCommit={(values) => change(picked(values))}
					>
						<Slider.Track className="slider-track">
							<Slider.Range className="slider-range" />
						</Slider.Track>
						<Slider.Thumb className="slider-thumb" aria-label={l.minimum} />
						<Slider.Thumb className="slider-thumb" aria-label={l.maximum} />
					</Slider.Root>
				</>
			)}
			<div className="range-values">
				{(["min", "max"] as const).map((key) => (
					<label key={key}>
						{key === "min" ? l.minimum : l.maximum}
						<span>
							<input
								type="number"
								step="any"
								value={bounds[key] ?? ""}
								placeholder={values.length ? String(key === "min" ? min : max) : l.any}
								onChange={(e) =>
									change({ ...bounds, [key]: e.target.value === "" ? undefined : e.target.valueAsNumber })
								}
							/>
							{unit}
						</span>
					</label>
				))}
			</div>
		</div>
	)
}

type Props = Controls & { column: Field }
/** Pro works on a number with cards above the table. The percentile has none, because it is worked out before them. */
const hasCards = (view: ResolvedView, { id, format }: Field) => view.pro && format !== "text" && id !== "rank"
/** Risk is a list of levels to tick here, so only the other numbers are filtered with a card. */
const hasFilterCard = (view: ResolvedView, column: Field) => hasCards(view, column) && column.format !== "risk"
const cardOf = (view: ResolvedView, id: string) =>
	view.transforms.steps.findIndex((step) => step.kind === "range" && step.column === id)
/** The search box covers names and symbols, and the tabs cover categories, so those columns only sort. */
const filterable = ({ id, format }: Field) => format !== "text" || id === "family" || id === "asOf"
function sortLabels({ id, format }: Field) {
	if (id === "asOf") return { asc: l.oldest, desc: l.newest }
	return format === "text" ? { asc: l.alphabetic, desc: l.reverse } : { asc: l.ascending, desc: l.descending }
}

function Editor({ column: c, leave, ...props }: Props & { leave: () => void }) {
	const { view, update, rows, config, seek } = props
	const { filter, sort } = view.transforms
	const { id } = c
	const numeric = c.format !== "text" && c.format !== "risk"
	const unit =
		c.format === "percent" || id === "rank"
			? "%"
			: c.format === "price" || c.format === "cap"
				? SOURCES[view.source].currency
				: ""
	const saved = filter.ranges?.[id]
	const [bounds, setBounds] = useState<Bounds>(saved ?? {})
	// The saved range can also change outside this menu, for example in another tab.
	const savedKey = saved?.min + "|" + saved?.max
	const [seen, setSeen] = useState(savedKey)
	if (seen !== savedKey) {
		setSeen(savedKey)
		setBounds(saved ?? {})
	}
	const invalid = bounds.min !== undefined && bounds.max !== undefined && bounds.min > bounds.max
	const facet = id === "risk" || id === "family" ? id : undefined
	const active = activeFilters(props).filter((item) => item.id === id)
	const names = sortLabels(c)
	function applyRange(next: Bounds) {
		setBounds(next)
		if (next.min === undefined || next.max === undefined || next.min <= next.max)
			update({ ranges: { ...filter.ranges, [id]: next } })
	}
	function clear() {
		setBounds({})
		update(Object.assign({}, ...active.map((item) => item.clear), facet && { [id]: undefined }))
	}
	const card = cardOf(view, id)
	function openCard(kind: (typeof groups)[number]["kinds"][number]) {
		leave()
		if (kind === "range" && card >= 0) return seek(card)
		const steps = [...view.transforms.steps, makeStep(config, kind, id)]
		update({ steps, period: view.period })
		seek(steps.length - 1)
	}
	return (
		<>
			{c.description && <p className="column-help">{c.description}</p>}
			<div role="group" aria-label={l.sort + " " + c.header} className="column-sort">
				{(["asc", "desc"] as const).map((dir) => {
					const Icon = dir === "asc" ? ArrowUpNarrowWide : ArrowDownWideNarrow
					const pressed = sort.id === id && sort.desc === (dir === "desc")
					return (
						<button
							key={dir}
							type="button"
							aria-pressed={pressed}
							onClick={() => update({ sort: id, period: view.period, dir })}
						>
							<Icon />
							<span>{names[dir]}</span>
							{pressed && <Check />}
						</button>
					)
				})}
			</div>
			{hasCards(view, c) && (
				<div className="column-cards">
					{groups.map(
						({ label, help, kinds: [kind] }) =>
							(kind !== "range" || hasFilterCard(view, c)) && (
								<Popover.Close asChild key={kind}>
									<button type="button" onClick={() => openCard(kind)}>
										{kind === "range" ? <Funnel /> : kind === "first" ? <ListOrdered /> : <Highlighter />}
										<span>
											{label}
											<small>{kind === "range" && card >= 0 ? l.showFilter : help}</small>
										</span>
									</button>
								</Popover.Close>
							),
					)}
				</div>
			)}
			{hasFilterCard(view, c) ? null : facet ? (
				<FacetList {...props} facet={facet} />
			) : numeric ? (
				<Range column={c} rows={rows} bounds={bounds} preview={setBounds} change={applyRange} unit={unit} />
			) : (
				id === "asOf" && (
					<label className="column-text">
						{l.date}
						<input
							type="date"
							value={filter.date ?? ""}
							onChange={(e) => update({ date: e.target.value || undefined })}
						/>
					</label>
				)
			)}
			{invalid && <p role="alert">{l.invalidRange}</p>}
			{filterable(c) && (!hasFilterCard(view, c) || active.length > 0) && (
				<div className="column-footer">
					<button type="button" className="control" disabled={!active.length && !invalid} onClick={clear}>
						{l.clearFilter}
					</button>
				</div>
			)}
		</>
	)
}

export function ColumnMenu(props: Props) {
	const { column, view } = props
	const { sort } = view.transforms
	const filters =
		activeFilters(props).filter((item) => item.id === column.id).length +
		(view.pro && cardOf(view, column.id) >= 0 ? 1 : 0)
	const left = useRef(false)
	const sorted = sort.id === column.id
	const Direction = sort.desc ? ArrowDown : ArrowUp
	const label = (filterable(column) ? l.menu : l.sortMenu) + " · " + column.header + (filters ? " · " + l.filtered : "")
	return (
		<Popover.Root>
			<Popover.Trigger asChild>
				<button
					type="button"
					className="column-menu"
					aria-label={label}
					title={label}
					data-sorted={sorted}
					data-active={filters > 0}
				>
					{sorted && <Direction />}
					{filters > 0 && <Funnel fill="currentColor" />}
					{!sorted && !filters && <ChevronDown />}
					{filters > 1 && <span className="count">{filters}</span>}
				</button>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					aria-label={label}
					align="center"
					sideOffset={6}
					collisionPadding={10}
					className="studio-pop column-panel"
					onCloseAutoFocus={(event) => {
						// On the way to a card, the focus must not return here.
						if (left.current) event.preventDefault()
						left.current = false
					}}
				>
					<Editor {...props} leave={() => (left.current = true)} />
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
