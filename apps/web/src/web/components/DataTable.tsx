import type { SnapshotRow } from "@fundstats/shared/api"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react"
import { useEffect, useRef } from "react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table"

import { sparklinesQuery } from "../api.ts"
import { risk, riskLabel } from "../filters.ts"
import { formatCap, formatNumber, formatPercent, formatPrice, trendClass } from "../format.ts"
import { labels as l } from "../labels.ts"
import type { useResults } from "../results.ts"
import { NAME_COLUMN } from "../search.ts"
import { sourceParams } from "../sources.ts"
import type { NumericColumn, Field } from "../tables/types.ts"
import { ColumnMenu } from "./ColumnMenu.tsx"
import type { Controls } from "./Controls.tsx"
import { Sparkline } from "./Sparkline.tsx"
import { Tip } from "./Tip.tsx"

const formats = { number: formatNumber, price: formatPrice, cap: formatCap, percent: formatPercent }
function display(row: SnapshotRow, c: NumericColumn, value: number | null) {
	if (c.format === "risk") {
		const name = risk(row)
		return name ? riskLabel(name) : "–"
	}
	if (value === null) return "–"
	if (c.id === "marketRank") return String(value)
	if (c.id === "mom") return formatPercent(value)
	return formats[c.format](value) + (c.id === "rank" ? "%" : "")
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
	const { visible, sorted } = results
	const body = useRowNavigation(view.pro)
	const { data: series } = useQuery({ ...sparklinesQuery(config.source), enabled: view.output.spark })
	const headers: Field[] = [
		{ id: NAME_COLUMN, header: config.categories ? l.fund : l.coin, format: "text", value: (r) => r.name },
		...visible,
	]
	return (
		<Table className={config.categories ? "fund-table" : "coin-table"}>
			<TableHeader>
				<TableRow>
					{headers.map((c) => {
						const sorted = c.id === view.transforms.sort.id
						return (
							<TableHead
								data-field={c.id}
								key={c.id}
								aria-sort={sorted ? (view.transforms.sort.desc ? "descending" : "ascending") : "none"}
							>
								{view.pro ? (
									<ColumnMenu {...props} column={c} sort={onSortChange} />
								) : (
									<button
										type="button"
										aria-label={l.sort + " " + c.header}
										onClick={() => onSortChange(c.id, sorted ? !view.transforms.sort.desc : c.id !== NAME_COLUMN)}
									>
										{c.id === "cap" || c.id === "price" ? (
											<>
												<span className="wide-title">{c.header}</span>
												<span className="narrow-title">{c.id === "cap" ? l.capShort : l.price}</span>
											</>
										) : (
											c.header
										)}
										{sorted && (view.transforms.sort.desc ? <ArrowDown /> : <ArrowUp />)}
									</button>
								)}
								{c.description && <Tip title={c.header} text={c.description} />}
							</TableHead>
						)
					})}
					<TableHead aria-label={l.detail} />
				</TableRow>
			</TableHeader>
			<TableBody ref={body}>
				{sorted.map((row, index) => {
					const category = config.categories?.find((c) => c.value === row.category)?.label ?? row.category
					const level = risk(row)
					return (
						<TableRow key={row.instrumentId}>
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
										{view.output.spark && <Sparkline values={series?.get(row.externalId)} />}
									</div>
									{!view.pro && (
										<small>
											{config.categories
												? [category, level && riskLabel(level) + " " + l.riskSuffix].filter(Boolean).join(" · ")
												: row.symbol}
										</small>
									)}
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
											className={c.format === "percent" || c.id === "mom" ? trendClass(value) : undefined}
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
					)
				})}
				{!sorted.length && (
					<TableRow>
						<TableCell colSpan={headers.length + 1}>{l.empty}</TableCell>
					</TableRow>
				)}
			</TableBody>
		</Table>
	)
}
