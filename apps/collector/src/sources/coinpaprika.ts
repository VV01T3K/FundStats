import * as CoinPaprika from "@fundstats/clients/CoinPaprika"
import { metrics } from "@fundstats/shared/metrics"
import { SOURCES } from "@fundstats/shared/sources"
import * as Effect from "effect/Effect"

import { defineSource, request } from "./Source.ts"

const info = SOURCES.coinpaprika

const TOP = 100

const inTop = (ticker: { readonly rank: number }) => ticker.rank > 0 && ticker.rank <= TOP

/**
 * Drops tickers ranked below the top 100 before the response is stored or
 * decoded. Entries without a numeric rank are kept (at most 2×TOP), so a
 * changed upstream shape still leaves a payload to inspect.
 */
const trimTickers = (raw: unknown): unknown =>
	Array.isArray(raw)
		? raw
				.filter((ticker: unknown) => {
					const rank = (ticker as { rank?: unknown } | null)?.rank
					return typeof rank !== "number" || inTop({ rank })
				})
				.slice(0, TOP * 2)
		: raw

export const coinpaprika = defineSource({
	info,
	// It returns ~2000 coins ordered by rank; only the top 100 are kept, also in the stored raw payload.
	fetch: request(info.id, CoinPaprika.getTickers({ quotes: "PLN" })).pipe(Effect.map(trimTickers)),
	payload: CoinPaprika.GetTickersResponse,
	// The free tier's 30d and 1y changes have been placeholders (one value for
	// every coin), so only 1h, 24h and 7d are stored.
	normalize: (tickers) =>
		tickers.filter(inTop).map((ticker) => ({
			externalId: ticker.id,
			name: ticker.name,
			symbol: ticker.symbol,
			category: null,
			currency: info.currency,
			metadata: { marketCap: ticker.quotes.PLN.market_cap ?? null },
			asOf: null,
			value: ticker.quotes.PLN.price,
			metrics: metrics({
				rank: ticker.rank,
				change_1h: ticker.quotes.PLN.percent_change_1h,
				change_24h: ticker.quotes.PLN.percent_change_24h,
				change_7d: ticker.quotes.PLN.percent_change_7d,
			}),
		})),
})
