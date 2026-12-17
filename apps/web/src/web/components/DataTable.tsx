import type { SnapshotRow } from "@fundstats/shared/api"
import { Link } from "@tanstack/react-router"
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table"

import { risk, riskLabel } from "../filters.ts"
import { formatCap, formatNumber, formatPercent, formatPrice, trendClass } from "../format.ts"
import { labels as l } from "../labels.ts"
import type { useResults } from "../results.ts"
import { NAME_COLUMN, type ResolvedView } from "../search.ts"
import { sourceParams } from "../sources.ts"
import type { NumericColumn, TableConfig } from "../tables/types.ts"
import { Tip } from "./Tip.tsx"

const formats = { number: formatNumber, price: formatPrice, cap: formatCap, percent: formatPercent }
function display(row: SnapshotRow, c: NumericColumn, value: number | null) {
	if (c.format === "risk") {
		const name = risk(row)
		return name ? riskLabel(name) : "–"
	}
	if (value === null) return "–"
	return formats[c.format](value) + (c.id === "rank" ? "%" : "")
}

interface Props {
	config: TableConfig
	view: ResolvedView
	results: ReturnType<typeof useResults>
	latest: string
	onSortChange: (sort: string, desc: boolean) => void
}

export function DataTable({ config, view, results, latest, onSortChange }: Props) {
	const { numeric, sorted } = results
	const headers = [{ id: NAME_COLUMN, header: config.categories ? l.fund : l.coin, description: undefined }, ...numeric]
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
								{c.description && <Tip title={c.header} text={c.description} />}
							</TableHead>
						)
					})}
					<TableHead aria-label={l.detail} />
				</TableRow>
			</TableHeader>
			<TableBody>
				{sorted.map((row) => {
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
									<strong>{row.name}</strong>
									<small>
										{config.categories
											? [category, level && riskLabel(level) + " " + l.riskSuffix].filter(Boolean).join(" · ")
											: row.symbol}
									</small>
									{config.categories && (!row.asOf || row.asOf < latest) && (
										<small className="older">
											{row.asOf ? l.older + " · " + row.asOf : l.missing + " · " + l.date}
										</small>
									)}
								</Link>
							</TableCell>
							{numeric.map((c) => {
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
											className={c.format === "percent" ? trendClass(value) : undefined}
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
