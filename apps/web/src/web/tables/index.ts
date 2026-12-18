import { momentum } from "@fundstats/shared/metrics"
import type { SourceId } from "@fundstats/shared/sources"

import { family, marketCap } from "../filters.ts"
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

const coinInfo: TableConfig["info"] = [{ id: "ticker", header: labels.symbol, format: "text", value: (r) => r.symbol }]
const marketRank = {
	id: "marketRank",
	header: labels.marketRank,
	format: "number",
	value: (r) => r.metrics.rank ?? null,
} satisfies TableConfig["columns"][number]
const stops = [0, 5, 10, 20, 30, 40, 50]
/** Column configuration per source. A new source only needs an entry here. */
export const TABLES = {
	mbank: {
		source: "mbank",
		stops,
		info: [
			{ id: "category", header: labels.category, format: "text", value: (r) => r.category },
			{ id: "family", header: labels.family, format: "text", value: family },
			{ id: "asOf", header: labels.date, format: "text", value: (r) => r.asOf },
		],
		columns: [
			{
				id: "risk",
				header: labels.risk,
				description: labels.help.risk,
				value: (row) => (typeof row.metadata.riskScale === "number" ? row.metadata.riskScale : null),
				format: "risk",
			},
			percent("1d", "change_1d"),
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
			percent("5y", "change_5y"),
			percent("max", "change_max", labels.sinceLaunch),
			price(labels.unit),
		],
		defaultSort: "1m",
		categories: Object.entries(labels.categories).map(([value, label]) => ({ value, label })),
		defaultThreshold: 5,
	},
	coingecko: {
		source: "coingecko",
		info: coinInfo,
		stops: [0, 10, 20, 30, 40, 50],
		columns: [
			price(labels.price + " (PLN)"),
			cap,
			marketRank,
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
		info: coinInfo,
		stops,
		columns: [
			price(labels.price + " (PLN)"),
			cap,
			marketRank,
			percent("1h", "change_1h"),
			percent("24h", "change_24h"),
			percent("7d", "change_7d"),
		],
		defaultSort: "7d",
		defaultThreshold: 10,
	},
	coinmarketcap: {
		source: "coinmarketcap",
		info: coinInfo,
		stops: [0, 10, 20, 30, 40, 50],
		columns: [
			price(labels.price + " (USD)"),
			cap,
			marketRank,
			percent("1h", "change_1h"),
			percent("24h", "change_24h"),
			percent("7d", "change_7d"),
			percent("30d", "change_30d"),
			percent("60d", "change_60d"),
			percent("90d", "change_90d"),
		],
		defaultSort: "30d",
		defaultThreshold: 40,
	},
} as const satisfies Record<SourceId, TableConfig>

export const getTable = (source: SourceId): TableConfig => TABLES[source]
