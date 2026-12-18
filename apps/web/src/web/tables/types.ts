import type { SnapshotRow } from "@fundstats/shared/api"
import type { SourceId } from "@fundstats/shared/sources"

import { periodLabel } from "../labels.ts"

export interface NumericColumn {
	/** Stable id, also the URL value: ?sort=1m, ?period=7d. */
	readonly id: string
	readonly header: string
	/** Tooltip on the header. */
	readonly description?: string
	readonly value: (row: SnapshotRow) => number | null
	/** percent: "+1.23 %", coloured green/red. number: plain, coloured. price: plain. */
	readonly format: "percent" | "number" | "price" | "cap" | "risk"
}

export const isSigned = (column: NumericColumn) => column.format === "percent" || column.id === "mom"

export interface TableConfig {
	readonly source: SourceId
	readonly info: readonly TextColumn[]
	readonly stops: readonly number[]
	readonly columns: ReadonlyArray<NumericColumn>
	/** Column sorted by default (descending). Crypto tables sort by the selected period by default. */
	readonly defaultSort: string
	/** Category filter (funds). `all` is always offered first. */
	readonly categories?: ReadonlyArray<{ readonly value: string; readonly label: string }>
	readonly defaultThreshold: number
}

/** Reads a stored metric; missing means no data. */
const metric =
	(name: string) =>
	(row: SnapshotRow): number | null =>
		row.metrics[name] ?? null

export const percent = (id: string, metricName: string, header = periodLabel(id)): NumericColumn => ({
	id,
	header,
	value: metric(metricName),
	format: "percent",
})

interface TextColumn {
	id: string
	header: string
	format: "text"
	description?: string
	value: (row: SnapshotRow) => string | null
}
export type Field = NumericColumn | TextColumn

export function fields(config: TableConfig): readonly Field[] {
	return [...config.columns, ...config.info]
}
