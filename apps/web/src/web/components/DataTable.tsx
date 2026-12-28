import { useSortable } from "@dnd-kit/react/sortable"
import type { SnapshotRow } from "@fundstats/shared/api"
import { Link } from "@tanstack/react-router"
import { ChevronLeft, ChevronRight, ArrowUpRight, ScanLine } from "lucide-react"
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table"

import { risk, riskLabel } from "../filters.ts"
import { metricFormat, trendClass } from "../format.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { moveColumn } from "../order.ts"
import type { useResults } from "../results.ts"
import { NAME_COLUMN } from "../search.ts"
import { sourceParams } from "../sources.ts"
import { isSigned, type NumericColumn, type Field } from "../tables/types.ts"
import { ColumnMenu } from "./ColumnMenu.tsx"
import type { Controls } from "./Controls.tsx"
import { MorphIcon, SortArrow } from "./MorphIcon.tsx"
import { Settings } from "./Settings.tsx"
import { Sortable } from "./Sortable.tsx"

function display(row: SnapshotRow, c: NumericColumn, value: number | null) {
	if (c.format === "risk") {
		const name = risk(row)
		return name ? riskLabel(name) : "–"
	}
	if (value === null) return "–"
	if (c.id === "marketRank") return String(value)
	return metricFormat[c.format](value) + (c.id === "rank" ? "%" : "")
}

function useRowNavigation(enabled: boolean) {
	const body = useRef<HTMLTableSectionElement>(null)
	useEffect(() => {
		if (!enabled) return
		function move(event: KeyboardEvent) {
			const { key, target } = event
			if (
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				!(target instanceof HTMLElement) ||
				(target !== document.body && !target.matches(".instrument"))
			)
				return
			const arrow = key === "ArrowDown" || key === "ArrowUp"
			if (arrow ? !target.matches(".instrument") : key !== "j" && key !== "k") return
			const links = Array.from(body.current!.querySelectorAll<HTMLAnchorElement>(".instrument"))
			const index = links.findIndex((link) => link === target)
			const forward = key === "j" || key === "ArrowDown"
			const next = index < 0 ? (forward ? 0 : links.length - 1) : index + (forward ? 1 : -1)
			event.preventDefault()
			links[next]?.focus()
		}
		document.addEventListener("keydown", move)
		return () => document.removeEventListener("keydown", move)
	}, [enabled])
	return body
}

/** Shown when the column is too narrow for its whole name. */
function shortName({ id, format }: Field) {
	if (Object.hasOwn(l.short, id)) return l.short[id as keyof typeof l.short]
	return format === "percent" ? id.toUpperCase() : undefined
}

function HeaderCell({
	column: c,
	index,
	place,
	draggable,
	onSortChange,
	...props
}: Controls & {
	column: Field
	index: number
	place: number
	draggable: boolean
	onSortChange: (sort: string, desc: boolean) => void
}) {
	const { ref, isDragging } = useSortable({ id: c.id, index, disabled: !draggable })
	const { sort } = props.view.transforms
	const sorted = c.id === sort.id
	const short = shortName(c)
	return (
		<TableHead
			data-field={c.id}
			data-place={place}
			// dnd-kit makes the cell it knows about focusable, so a column that stays put is not handed over.
			ref={draggable ? ref : undefined}
			data-draggable={draggable}
			data-dragging={isDragging}
			aria-sort={sorted ? (sort.desc ? "descending" : "ascending") : "none"}
		>
			<div className="column-title">
				<button
					type="button"
					aria-label={l.sort + " " + c.header}
					onClick={() => onSortChange(c.id, sorted ? !sort.desc : c.id !== NAME_COLUMN)}
				>
					<span className={short && "wide-title"}>{c.header}</span>
					{short && <span className="narrow-title">{short}</span>}
				</button>
				<ColumnMenu {...props} column={c} />
			</div>
		</TableHead>
	)
}

interface Props extends Controls {
	results: ReturnType<typeof useResults>
	cutoff: string
	onSortChange: (sort: string, desc: boolean) => void
	reset: () => void
	empty: ReactNode
}

/** How wide the table must be to show this many columns beside the name. */
const widthFor = (count: number) => (count <= 2 ? 0 : count === 3 ? 500 : 180 + 121 * count)

/** Until the browser has measured the table, CSS leaves out the columns that will not fit, so none disappear later. */
function Unmeasured({ columns }: { columns: number }) {
	const rules = Array.from({ length: columns }, (_, i) => {
		const hide = `[data-place="${i}"]{display:none}`
		return i < 2 ? "" : `@container (width < ${widthFor(i + 1)}px){${hide}}`
	})
	return <style>{rules.join("") + `@container (width >= ${widthFor(columns)}px){.column-pages{display:none}}`}</style>
}

export function DataTable({ results, cutoff, onSortChange, reset, empty, ...props }: Props) {
	const { view, config } = props
	const { numbers } = view.output
	const { sorted, visible: columns } = results
	const container = useRef<HTMLDivElement>(null)
	const [width, setWidth] = useState(0)
	const [start, setStart] = useState(0)
	useLayoutEffect(() => {
		setWidth(container.current!.clientWidth)
		const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
		observer.observe(container.current!)
		return () => observer.disconnect()
	}, [])
	const measured = width > 0
	const cut = measured ? columns.findIndex((_, i) => width < widthFor(i + 1)) : -1
	const size = cut < 0 ? columns.length : cut
	const offset = Math.min(Math.floor(start / size), Math.ceil(columns.length / size) - 1) * size
	const visible = columns.slice(offset, offset + size)
	const end = offset + visible.length
	const order = columns.find((c) => c.id === view.transforms.sort.id)
	const body = useRowNavigation(view.pro)
	const { boundary } = results
	const limit = sorted.length + results.outside.length
	const { preferred } = useMode()
	const places = new Map(results.overall.map((row, i) => [row, i + 1]))
	const headers: Field[] = [
		{ id: NAME_COLUMN, header: config.categories ? l.fund : l.coin, format: "text", value: (r) => r.name },
		...visible,
	]
	const span = (measured ? headers.length : Math.min(3, headers.length)) + (numbers === "off" ? 1 : 2)
	return (
		<div ref={container} className="table-view">
			{!measured && <Unmeasured columns={columns.length} />}
			{(measured ? size < columns.length : columns.length > 2) && (
				<div className="column-pages">
					<span aria-live="polite">{measured && `${l.columns} ${offset + 1}–${end} ${l.of} ${columns.length}`}</span>
					{order && !visible.includes(order) && (
						<span>
							{l.orderedBy} {order.header}
							<MorphIcon
								icon={view.transforms.sort.desc ? SortArrow.down : SortArrow.up}
								label={view.transforms.sort.desc ? l.descending : l.ascending}
							/>
						</span>
					)}
					<button
						type="button"
						aria-label={l.prevColumns}
						onClick={() => setStart(offset ? offset - size : columns.length - 1)}
					>
						<ChevronLeft />
					</button>
					<button type="button" aria-label={l.nextColumns} onClick={() => setStart(end === columns.length ? 0 : end)}>
						<ChevronRight />
					</button>
				</div>
			)}
			<Sortable
				from="buttons"
				move={(from, to) => {
					const { order, locks } = view.output
					props.update({ order: moveColumn(order, locks, columns[from]!.id, columns[to]!.id).join(",") })
				}}
			>
				<Table className={config.categories ? "fund-table" : "coin-table"}>
					<TableHeader>
						<TableRow>
							{numbers !== "off" && (
								<TableHead data-field="number" title={numbers === "overall" ? l.numbersOverall : l.numbersList}>
									#
								</TableHead>
							)}
							{headers.map((c, i) => (
								<HeaderCell
									key={c.id}
									column={c}
									index={offset + i - 1}
									place={i - 1}
									draggable={preferred.drag && c.id !== NAME_COLUMN && !Object.hasOwn(view.output.locks, c.id)}
									onSortChange={onSortChange}
									{...props}
								/>
							))}
							<TableHead data-field="more">
								<Settings reset={reset} {...props} />
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody ref={body}>
						{empty && (
							<TableRow className="empty-row">
								<TableCell colSpan={span}>{empty}</TableCell>
							</TableRow>
						)}
						{[...sorted, ...results.outside].map((row, index) => {
							const category = config.categories?.find((c) => c.value === row.category)?.label ?? row.category
							const level = risk(row)
							return (
								<Fragment key={row.instrumentId}>
									{index === sorted.length && boundary && (
										<TableRow className="cut">
											<TableCell colSpan={span}>
												<div>
													<ScanLine />
													<strong>{l.outside}</strong>
													<span>
														{l.next} {results.outside.length} {l.by} {results.stages[boundary.index]!.column.header} ·{" "}
														{l.outsideNote}
													</span>
													<button
														type="button"
														onClick={() =>
															props.update({
																steps: view.transforms.steps.with(boundary.index, {
																	...boundary.step,
																	value: limit,
																}),
															})
														}
													>
														{boundary.step.kind === "first" ? l.first : l.last} {limit} <ArrowUpRight />
													</button>
												</div>
											</TableCell>
										</TableRow>
									)}
									<TableRow className={index >= sorted.length ? "outside" : undefined}>
										{numbers !== "off" && (
											<TableCell data-field="number">{numbers === "overall" ? places.get(row) : index + 1}</TableCell>
										)}
										<TableCell data-field="name">
											<Link
												preload={false}
												className="instrument"
												to="/$kind/$source/$externalId"
												params={{ ...sourceParams(config.source), externalId: row.externalId }}
												search={true}
											>
												<strong>{row.name}</strong>
												<small>
													{config.categories
														? [category, !view.pro && level && riskLabel(level) + " " + l.riskSuffix]
																.filter(Boolean)
																.join(" · ")
														: row.symbol}
												</small>
												{config.categories && (!row.asOf || row.asOf < cutoff) && (
													<small className="older">
														{row.asOf ? l.older + " · " + row.asOf : l.missing + " · " + l.date}
													</small>
												)}
											</Link>
										</TableCell>
										{visible.map((c, place) => {
											if (c.format === "text")
												return (
													<TableCell key={c.id} data-place={place} data-field={c.id}>
														{(c.id === "category" ? category : c.value(row)) ?? "–"}
													</TableCell>
												)
											const value = c.value(row)
											const highlight = results.highlight(c, row)
											const scale =
												typeof highlight === "number"
													? {
															backgroundColor: `color-mix(in srgb,var(--primary) calc(var(--shade) * ${0.2 + highlight * 0.8}),transparent)`,
														}
													: undefined
											return (
												<TableCell
													key={c.id}
													data-place={place}
													data-field={c.id}
													data-scale={scale && true}
													style={scale}
												>
													<span
														data-highlighted={highlight === true || undefined}
														className={isSigned(c) ? trendClass(value) : undefined}
													>
														{value === null && c.format !== "risk" ? (
															<span className="missing">{l.missing}</span>
														) : (
															display(row, c, value)
														)}
													</span>
												</TableCell>
											)
										})}
										<TableCell data-field="more">
											<Link
												preload={false}
												tabIndex={-1}
												aria-label={l.detail + " · " + row.name}
												to="/$kind/$source/$externalId"
												params={{ ...sourceParams(config.source), externalId: row.externalId }}
												search={true}
											>
												<ChevronRight aria-hidden="true" />
											</Link>
										</TableCell>
									</TableRow>
								</Fragment>
							)
						})}
					</TableBody>
				</Table>
			</Sortable>
		</div>
	)
}
