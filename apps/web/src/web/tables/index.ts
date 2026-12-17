import { momentum } from "@fundstats/shared/metrics"
import type { SourceId } from "@fundstats/shared/sources"

import { marketCap } from "../filters.ts"
import { labels } from "../labels.ts"
import { percent, type TableConfig } from "./types.ts"

const price = (header: string) =>
	({ id: "price", header, value: (row) => row.value, format: "price" }) satisfies TableConfig["columns"][number]

const cap = {
	id: "cap",
	header: labels.cap,
	description: labels.help.cap,
	value: marketCap,
	format: "cap",
} satisfies TableConfig["columns"][number]

/** Column configuration per source. A new source only needs an entry here. */
export const TABLES = {
	mbank: {
		source: "mbank",
		columns: [
			{
				id: "risk",
				header: labels.risk,
				description: labels.help.risk,
				value: (row) => (typeof row.metadata.riskScale === "number" ? row.metadata.riskScale : null),
				format: "risk",
			},
			percent("1m", "change_1m"),
			percent("3m", "change_3m"),
			percent("6m", "change_6m"),
			percent("1y", "change_1y"),
			{
				id: "mom",
				header: labels.momentum,
				description: labels.help.momentum,
				value: (row) => momentum(row.metrics),
				format: "number",
			},
			percent("3y", "change_3y"),
			price(labels.unit),
		],
		defaultSort: "1m",
		categories: Object.entries(labels.categories).map(([value, label]) => ({ value, label })),
		defaultThreshold: 5,
	},
	coingecko: {
		source: "coingecko",
		columns: [
			price(labels.price + " (PLN)"),
			cap,
			percent("24h", "change_24h"),
			percent("7d", "change_7d"),
			percent("30d", "change_30d"),
			percent("200d", "change_200d"),
			percent("1y", "change_1y"),
		],
		defaultSort: "1y",
		defaultThreshold: 50,
	},
	coinpaprika: {
		source: "coinpaprika",
		columns: [
			price(labels.price + " (PLN)"),
			cap,
			percent("1h", "change_1h"),
			percent("24h", "change_24h"),
			percent("7d", "change_7d"),
		],
		defaultSort: "7d",
		defaultThreshold: 10,
	},
	coinmarketcap: {
		source: "coinmarketcap",
		columns: [
			price(labels.price + " (USD)"),
			cap,
			percent("7d", "change_7d"),
			percent("30d", "change_30d"),
			percent("60d", "change_60d"),
			percent("90d", "change_90d"),
		],
		defaultSort: "30d",
		defaultThreshold: 10,
	},
} as const satisfies Record<SourceId, TableConfig>

export const getTable = (source: SourceId): TableConfig => TABLES[source]
