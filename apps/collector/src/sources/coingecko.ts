import * as CoinGecko from "@fundstats/clients/CoinGecko"
import { metrics } from "@fundstats/shared/metrics"
import { SOURCES } from "@fundstats/shared/sources"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"

import { CollectorConfig } from "../config.ts"
import { defineSource, request } from "./Source.ts"

const info = SOURCES.coingecko

export const coingecko = defineSource({
	info,
	fetch: Effect.gen(function* () {
		const { coingeckoApiKey } = yield* CollectorConfig
		return yield* request(
			info.id,
			CoinGecko.getCoinsMarkets({
				vs_currency: "pln",
				order: "market_cap_desc",
				per_page: 100,
				page: 1,
				price_change_percentage: "1y,200d,30d,7d,24h",
			}),
		).pipe(Effect.provide(CoinGecko.credentials({ apiKey: Option.getOrUndefined(coingeckoApiKey) })))
	}),
	payload: CoinGecko.GetCoinsMarketsResponse,
	normalize: (coins) =>
		coins.map((coin) => ({
			externalId: coin.id,
			name: coin.name,
			symbol: coin.symbol.toUpperCase(),
			category: null,
			currency: info.currency,
			metadata: { image: coin.image ?? null, marketCap: coin.market_cap ?? null },
			asOf: null,
			value: coin.current_price,
			metrics: metrics({
				rank: coin.market_cap_rank,
				change_24h: coin.price_change_percentage_24h_in_currency,
				change_7d: coin.price_change_percentage_7d_in_currency,
				change_30d: coin.price_change_percentage_30d_in_currency,
				change_200d: coin.price_change_percentage_200d_in_currency,
				change_1y: coin.price_change_percentage_1y_in_currency,
			}),
		})),
})
