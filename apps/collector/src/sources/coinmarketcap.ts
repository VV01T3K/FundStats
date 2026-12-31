import * as CoinMarketCap from "@fundstats/clients/CoinMarketCap"
import type { NormalizedRow } from "@fundstats/db/RunStore"
import { metrics } from "@fundstats/shared/metrics"
import { SOURCES } from "@fundstats/shared/sources"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

import { CollectorConfig } from "../config.ts"
import { defineSource, request } from "./Source.ts"

const info = SOURCES.coinmarketcap

const TOP = 100

/** What the collector stores: the response body tagged with the endpoint it came from. */
export const CmcPayload = Schema.Union([
	Schema.Struct({ api: Schema.Literal("pro"), body: CoinMarketCap.GetListingsLatestResponse }),
	Schema.Struct({ api: Schema.Literal("web"), body: CoinMarketCap.GetWebListingResponse }),
])
export type CmcPayload = typeof CmcPayload.Type

const ranked = (rank: number | null | undefined): rank is number => typeof rank === "number" && rank > 0 && rank <= TOP

export const normalizeCmc = (payload: CmcPayload): ReadonlyArray<NormalizedRow> => {
	if (payload.api === "pro") {
		return payload.body.data.flatMap((coin) => {
			if (!ranked(coin.cmc_rank)) return []
			const usd = coin.quote.USD
			return [
				{
					externalId: String(coin.id),
					name: coin.name,
					symbol: coin.symbol,
					category: null,
					currency: info.currency,
					metadata: { slug: coin.slug ?? null, marketCap: usd.market_cap ?? null, api: "pro" },
					asOf: null,
					value: usd.price,
					metrics: metrics({
						rank: coin.cmc_rank,
						change_1h: usd.percent_change_1h,
						change_24h: usd.percent_change_24h,
						change_7d: usd.percent_change_7d,
						change_30d: usd.percent_change_30d,
						change_60d: usd.percent_change_60d,
						change_90d: usd.percent_change_90d,
					}),
				},
			]
		})
	}
	return payload.body.data.cryptoCurrencyList.flatMap((coin) => {
		const usd = coin.quotes.find((quote) => quote.name === "USD")
		if (!ranked(coin.cmcRank) || usd === undefined) return []
		return [
			{
				externalId: String(coin.id),
				name: coin.name,
				symbol: coin.symbol,
				category: null,
				currency: info.currency,
				metadata: { slug: coin.slug ?? null, marketCap: usd.marketCap ?? null, api: "web" },
				asOf: null,
				value: usd.price ?? null,
				metrics: metrics({
					rank: coin.cmcRank,
					change_1h: usd.percentChange1h,
					change_24h: usd.percentChange24h,
					change_7d: usd.percentChange7d,
					change_30d: usd.percentChange30d,
					change_60d: usd.percentChange60d,
					change_90d: usd.percentChange90d,
				}),
			},
		]
	})
}

export const coinmarketcap = defineSource<CmcPayload>({
	info,
	fetch: Effect.gen(function* () {
		const { cmcApiKey } = yield* CollectorConfig
		if (Option.isSome(cmcApiKey)) {
			const body = yield* request(
				info.id,
				CoinMarketCap.getListingsLatest({ start: 1, limit: TOP, convert: "USD" }),
			).pipe(Effect.provide(CoinMarketCap.credentials({ apiKey: cmcApiKey.value })))
			return { api: "pro", body }
		}
		// Fallback without a key. It asks for 5 rows beyond TOP because sponsored
		// index products without a rank take slots in the listing.
		const body = yield* request(
			info.id,
			CoinMarketCap.getWebListing({
				start: 1,
				limit: TOP + 5,
				sortBy: "rank",
				sortType: "desc",
				convert: "USD",
				cryptoType: "all",
				tagType: "all",
				audited: false,
			}),
		)
		return { api: "web", body }
	}),
	payload: CmcPayload,
	normalize: normalizeCmc,
})
