import { SOURCES } from "@fundstats/shared/sources"
import { Ellipsis, Funnel, Highlighter, X } from "lucide-react"
import { Popover, Slider } from "radix-ui"
import { useState } from "react"

import { roundedChange } from "../format.ts"
import { labels as l } from "../labels.ts"
import { canHighlight, isCount, target, type Bounds, type Step, type TableSearch } from "../search.ts"
import { isSigned, type Field, type NumericColumn } from "../tables/types.ts"
import { activeFilters } from "./ActiveFilters.tsx"
import { type Controls, Choice, FacetList, Segments } from "./Controls.tsx"
import { Tip } from "./Tip.tsx"

function Range({
	column,
	rows,
	bounds,
	change,
	unit,
}: Pick<Controls, "rows"> & { column: NumericColumn; bounds: Bounds; change: (bounds: Bounds) => void; unit: string }) {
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
						min={min}
						max={max}
						step={step}
						value={[left, right]}
						onValueChange={([low, high]) =>
							change({ ...(low !== min && { min: low }), ...(high !== max && { max: high }) })
						}
					>
						<Slider.Track>
							<Slider.Range />
						</Slider.Track>
						<Slider.Thumb aria-label={l.minimum} />
						<Slider.Thumb aria-label={l.maximum} />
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
function Editor({ column: c, close, ...props }: Props & { close: () => void }) {
	const { view, update, config, rows } = props
	const { filter, sort, rank, steps } = view.transforms
	const id = c.id
	const numeric = c.format !== "text" && c.format !== "risk"
	const measure = numeric && id !== "rank"
	const unit =
		c.format === "percent" || id === "rank"
			? "%"
			: c.format === "price" || c.format === "cap"
				? SOURCES[view.source].currency
				: ""
	const primary = !view.pro && id === view.period
	const active = steps.find((s) => canHighlight(s) && target(s, view.period) === id)
	const [rule, setRule] = useState<Step>(active ?? { column: id, kind: "off", value: config.defaultThreshold })
	const [patch, setPatch] = useState<TableSearch>({})
	const [bounds, setBounds] = useState<Bounds>(filter.ranges?.[id] ?? {})
	const invalid = bounds.min !== undefined && bounds.max !== undefined && bounds.min > bounds.max
	const key = id === "asOf" ? "date" : id === "ticker" ? "symbol" : "q"
	const order = patch.dir ?? (sort.id === id ? (sort.desc ? "desc" : "asc") : "")
	const rules = Object.entries(l.rules).filter(([kind]) =>
		primary ? kind === "move" || kind === "off" : kind !== "move" || (numeric && isSigned(c)),
	)
	const rankKey = id === view.period ? "period" : id
	const currentRank = "rank" in patch ? patch.rank : rank
	function submit(reset: boolean) {
		const changes: TableSearch = reset ? {} : { ...patch }
		if (reset) {
			for (const item of activeFilters(props)) if (item.id === id) Object.assign(changes, item.clear)
			if (id === "category" || id === "family" || id === "risk") changes[id] = undefined
			if (sort.id === id) Object.assign(changes, { sort: undefined, dir: undefined, period: view.period })
			if (rank === rankKey || rank === id) changes.rank = undefined
		} else if (numeric) changes.ranges = { ...filter.ranges, [id]: bounds }
		if (measure && (reset || (rule !== active && !(rule.kind === "off" && !active)))) {
			if (primary) changes.threshold = reset ? config.defaultThreshold : rule.kind === "off" ? 0 : rule.value
			else {
				const extras = view.pro ? steps : steps.slice(1)
				const next = extras.flatMap((s) => (s !== active ? [s] : reset || !canHighlight(rule) ? [] : [rule]))
				if (!reset && !active && canHighlight(rule)) next.push(rule)
				changes.steps = next
			}
		}
		update(changes)
		close()
	}
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault()
				if (!invalid) submit(false)
			}}
		>
			<div className="between">
				<h2>
					{c.header}
					{c.description && <Tip title={c.header} text={c.description} />}
				</h2>
				<Popover.Close type="button" aria-label={l.close}>
					<X />
				</Popover.Close>
			</div>
			<Segments
				label={l.sort}
				items={[
					{ value: "desc", label: id === "asOf" ? l.newest : c.format === "text" ? l.reverse : l.descending },
					{ value: "asc", label: id === "asOf" ? l.oldest : c.format === "text" ? l.alphabetic : l.ascending },
				]}
				active={[order]}
				change={(dir) => setPatch({ ...patch, sort: id, period: view.period, dir: dir === "asc" ? "asc" : "desc" })}
			/>
			{id === "risk" || id === "category" || id === "family" ? (
				<FacetList
					{...props}
					facet={id}
					view={{
						...view,
						transforms: {
							...view.transforms,
							filter: {
								...filter,
								...patch,
								category: "category" in patch ? (patch.category ?? "all") : filter.category,
							},
						},
					}}
					update={(next) => setPatch({ ...patch, ...next })}
				/>
			) : numeric ? (
				<Range column={c} rows={rows} bounds={bounds} change={setBounds} unit={unit} />
			) : (
				<label className="column-text">
					{id === "asOf" ? l.date : l.find}
					<input
						type={id === "asOf" ? "date" : "search"}
						maxLength={100}
						value={(key in patch ? patch[key] : filter[key]) ?? ""}
						onChange={(e) => setPatch({ ...patch, [key]: e.target.value || undefined })}
					/>
				</label>
			)}
			{invalid && <p role="alert">{l.invalidRange}</p>}
			{measure && (
				<div className="column-tools">
					<div className="between">
						<span>
							<Highlighter />
							{l.highlight}
						</span>
						<Choice
							label={l.highlight}
							items={rules.map(([id, header]) => ({ id, header }))}
							value={rule.kind}
							change={(kind) => setRule({ ...rule, kind: kind as Step["kind"], value: config.defaultThreshold })}
						/>
					</div>
					{rule.kind !== "off" && rule.kind !== "scale" && (
						<label className="between">
							{l.threshold}
							<span>
								<input
									type="number"
									required
									step={isCount(rule.kind) ? 1 : "any"}
									min={isCount(rule.kind) ? 1 : rule.kind === "move" ? 0 : undefined}
									max={primary ? 10000 : undefined}
									value={Number.isFinite(rule.value) ? rule.value : ""}
									onChange={(e) => setRule({ ...rule, value: e.target.valueAsNumber })}
								/>
								{!isCount(rule.kind) && unit}
							</span>
						</label>
					)}
					<label className="between">
						{l.rank}
						<input
							type="checkbox"
							checked={currentRank === rankKey || currentRank === id}
							onChange={(e) => setPatch({ ...patch, rank: e.target.checked ? rankKey : undefined })}
						/>
					</label>
				</div>
			)}
			<div className="between panel-footer">
				<Popover.Close type="button" className="link" onClick={() => submit(true)}>
					{l.resetColumn}
				</Popover.Close>
				<button type="submit" className="control primary" disabled={invalid}>
					{l.apply}
				</button>
			</div>
		</form>
	)
}

export function ColumnMenu(props: Props) {
	const { column, view } = props
	const [open, setOpen] = useState(false)
	const filtered = activeFilters(props).some((item) => item.id === column.id)
	const sorted = view.transforms.sort.id === column.id
	const label = l.menu + " · " + column.header + (filtered ? " · " + l.filtered : "")
	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger asChild>
				<button type="button" className="column-menu" aria-label={label} data-active={filtered}>
					{sorted && <span className="direction" data-desc={view.transforms.sort.desc} />}
					{filtered ? <Funnel /> : <Ellipsis className="idle" />}
				</button>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					aria-label={label}
					side="right"
					sticky="always"
					onOpenAutoFocus={(event) => {
						// Focus the panel without opening the heading's help tooltip.
						if (event.target instanceof HTMLElement) {
							event.preventDefault()
							event.target.focus({ preventScroll: true })
						}
					}}
					align="center"
					sideOffset={7}
					collisionPadding={10}
					className="studio-pop column-panel"
				>
					<Editor {...props} close={() => setOpen(false)} />
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
