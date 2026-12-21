import type { SnapshotRow } from "@fundstats/shared/api"
import { Link } from "@tanstack/react-router"
import { ChevronLeft, ChevronRight, ArrowUpRight, ScanLine } from "lucide-react"
import { Fragment, useEffect, useRef, useState } from "react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table"

import { risk, riskLabel } from "../filters.ts"
import { metricFormat, trendClass } from "../format.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import type { useResults } from "../results.ts"
import { NAME_COLUMN } from "../search.ts"
import { sourceParams } from "../sources.ts"
import { isSigned, type NumericColumn, type Field } from "../tables/types.ts"
import { ColumnMenu } from "./ColumnMenu.tsx"
import type { Controls } from "./Controls.tsx"
import { useReorder } from "./Order.tsx"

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
				target.closest('input,textarea,[role="dialog"],[contenteditable]')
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

interface Props extends Controls {
	results: ReturnType<typeof useResults>
	cutoff: string
	onSortChange: (sort: string, desc: boolean) => void
}
export function DataTable({ results, cutoff, onSortChange, ...props }: Props) {
	const { view, config } = props
	const { sorted, visible: columns } = results
	const container = useRef<HTMLDivElement>(null)
	const [width, setWidth] = useState(0)
	const [start, setStart] = useState(0)
	useEffect(() => {
		const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
		observer.observe(container.current!)
		return () => observer.disconnect()
	}, [])
	const size = width === 0 ? columns.length : width < 500 ? 2 : Math.max(3, Math.floor((width - 180) / 121))
	const offset = Math.min(Math.floor(start / size), Math.ceil(columns.length / size) - 1) * size
	const visible = columns.slice(offset, offset + size)
	const end = offset + visible.length
	const order = columns.find((c) => c.id === view.transforms.sort.id)
	const body = useRowNavigation(view.pro)
	const boundary = results.stages[results.boundary]
	const limit = sorted.length + results.outside.length
	const { dragProps } = useReorder(props)
	const { preferred } = useMode()
	const headers: Field[] = [
		{ id: NAME_COLUMN, header: config.categories ? l.fund : l.coin, format: "text", value: (r) => r.name },
		...visible,
	]
	return (
		<div ref={container} className="table-view">
			{size < columns.length && (
				<div className="column-pages">
					<span aria-live="polite">
						{l.columns} {offset + 1}–{end} {l.of} {columns.length}
					</span>
					{order && !visible.includes(order) && (
						<span>
							{l.orderedBy} {order.header}{" "}
							<span
								className="direction"
								data-desc={view.transforms.sort.desc}
								aria-label={view.transforms.sort.desc ? l.descending : l.ascending}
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
			<Table className={config.categories ? "fund-table" : "coin-table"}>
				<TableHeader>
					<TableRow>
						{headers.map((c) => {
							const sorted = c.id === view.transforms.sort.id
							return (
								<TableHead
									data-field={c.id}
									{...(preferred.drag && c.id !== NAME_COLUMN ? dragProps(c.id) : {})}
									key={c.id}
									aria-sort={sorted ? (view.transforms.sort.desc ? "descending" : "ascending") : "none"}
								>
									<div className="column-title">
										<button
											type="button"
											aria-label={l.sort + " " + c.header}
											onClick={() => onSortChange(c.id, sorted ? !view.transforms.sort.desc : c.id !== NAME_COLUMN)}
										>
											{c.id === "cap" || c.id === "price" || c.id === "mom" ? (
												<>
													<span className="wide-title">{c.header}</span>
													<span className="narrow-title">
														{c.id === "cap" ? l.capShort : c.id === "mom" ? l.momentumShort : l.price}
													</span>
												</>
											) : (
												<span>{c.header}</span>
											)}
										</button>
										<ColumnMenu {...props} column={c} />
									</div>
								</TableHead>
							)
						})}
						<TableHead aria-label={l.detail} />
					</TableRow>
				</TableHeader>
				<TableBody ref={body}>
					{[...sorted, ...results.outside].map((row, index) => {
						const category = config.categories?.find((c) => c.value === row.category)?.label ?? row.category
						const level = risk(row)
						return (
							<Fragment key={row.instrumentId}>
								{index === sorted.length && boundary && (
									<TableRow className="cut">
										<TableCell colSpan={headers.length + 1}>
											<div>
												<ScanLine />
												<strong>{l.outside}</strong>
												<span>
													{l.next} {results.outside.length} {l.by} {boundary.column.header} · {l.outsideNote}
												</span>
												<button
													type="button"
													onClick={() =>
														props.update({
															steps: view.transforms.steps.map((s, i) =>
																i === results.boundary ? { ...s, value: limit } : s,
															),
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
									<TableCell>
										<Link
											preload={false}
											className="instrument"
											to="/$kind/$source/$externalId"
											params={{ ...sourceParams(config.source), externalId: row.externalId }}
											search={true}
										>
											<div className="name-line">
												{view.pro && <span className="position">{index + 1}</span>}
												<strong>{row.name}</strong>
											</div>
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
									{visible.map((c) => {
										if (c.format === "text")
											return (
												<TableCell key={c.id} data-field={c.id}>
													{(c.id === "category" ? category : c.value(row)) ?? "–"}
												</TableCell>
											)
										const value = c.value(row)
										const highlight = results.highlight(c, row)
										const scale =
											typeof highlight === "number"
												? { backgroundColor: `color-mix(in srgb,var(--primary) ${6 + highlight * 24}%,transparent)` }
												: undefined
										return (
											<TableCell key={c.id} data-field={c.id} style={scale}>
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
									<TableCell>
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
		</div>
	)
}
