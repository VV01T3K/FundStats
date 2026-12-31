/**
 * CoinMarketCap, the operations FundStats uses: the official API, which needs a key, and the listing
 * coinmarketcap.com itself loads, which does not and is undocumented.
 * https://coinmarketcap.com/api/documentation/v1/#operation/getV1CryptocurrencyListingsLatest
 */
import * as API from "@distilled.cloud/core/api"
import * as Category from "@distilled.cloud/core/category"
import { API_ERRORS } from "@distilled.cloud/core/errors"
import {
	type RestErrorInfo,
	type RestParseErrorInfo,
	restProtocol,
	unknownErrorProps,
} from "@distilled.cloud/core/protocol-rest"
import * as SdkSchema from "@distilled.cloud/core/schema-lite-typed"
import * as T from "@distilled.cloud/core/trait"
import { UnknownErrorFields } from "@distilled.cloud/core/unknown-error"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Redacted from "effect/Redacted"
import * as Schema from "effect/Schema"

import { Retry } from "./retry.ts"

interface Config {
	readonly apiKey: Redacted.Redacted<string>
}

export class Credentials extends Context.Service<Credentials, Effect.Effect<Config>>()(
	"@fundstats/clients/CoinMarketCap/Credentials",
) {}

export const credentials = (config: Config) => Layer.succeed(Credentials, Effect.succeed(config))

/** A failure no other error describes. */
export class UnknownCoinMarketCapError extends SdkSchema.TaggedError<UnknownCoinMarketCapError>()(
	"UnknownCoinMarketCapError",
	UnknownErrorFields,
) {}

/** The response did not match its schema. Only raised where response validation is on. */
export class CoinMarketCapParseError extends SdkSchema.TaggedError<CoinMarketCapParseError>()(
	"CoinMarketCapParseError",
	{
		body: SdkSchema.Unknown,
		cause: SdkSchema.Unknown,
	},
).pipe(Category.withParseError) {}

const failures = {
	unknownError: (info: RestErrorInfo) => new UnknownCoinMarketCapError(unknownErrorProps(info)),
	parseError: ({ body, cause }: RestParseErrorInfo) => new CoinMarketCapParseError({ body, cause }),
}

const protocol = restProtocol({
	credentials: Credentials,
	baseUrl: () => "https://pro-api.coinmarketcap.com",
	headers: ({ apiKey }) => ({ accept: "application/json", "x-cmc_pro_api_key": Redacted.value(apiKey) }),
	...failures,
})

const webProtocol = restProtocol({
	credentials: Effect.succeed({}),
	baseUrl: () => "https://api.coinmarketcap.com/data-api/v3",
	headers: () => ({ accept: "application/json, text/plain, */*", referer: "https://coinmarketcap.com/" }),
	...failures,
})

const Change = Schema.optional(Schema.NullOr(Schema.Number))

export const GetListingsLatestResponse = Schema.Struct({
	status: Schema.Struct({ timestamp: Schema.String }),
	data: Schema.Array(
		Schema.Struct({
			id: Schema.Number,
			name: Schema.String,
			symbol: Schema.String,
			slug: Schema.optional(Schema.String),
			cmc_rank: Schema.NullOr(Schema.Number),
			quote: Schema.Struct({
				USD: Schema.Struct({
					price: Schema.NullOr(Schema.Number),
					market_cap: Schema.optional(Schema.NullOr(Schema.Number)),
					percent_change_1h: Change,
					percent_change_24h: Change,
					percent_change_7d: Change,
					percent_change_30d: Change,
					percent_change_60d: Change,
					percent_change_90d: Change,
				}),
			}),
		}),
	),
})

/** Coins with their latest quote, best rank first. The schema covers quotes in USD. */
export const getListingsLatest = API.make(() => ({
	input: Schema.Struct({
		start: Schema.optional(Schema.Number.pipe(T.Query())),
		limit: Schema.optional(Schema.Number.pipe(T.Query())),
		convert: Schema.Literal("USD").pipe(T.Query()),
	}).pipe(T.Http({ method: "GET", uri: "/v1/cryptocurrency/listings/latest", code: 200 })),
	output: GetListingsLatestResponse,
	serviceErrors: API_ERRORS,
	protocol,
	retry: Retry,
}))

export const GetWebListingResponse = Schema.Struct({
	status: Schema.Struct({ timestamp: Schema.String }),
	data: Schema.Struct({
		cryptoCurrencyList: Schema.Array(
			Schema.Struct({
				id: Schema.Number,
				name: Schema.String,
				symbol: Schema.String,
				slug: Schema.optional(Schema.String),
				// Sponsored index products are listed without a rank.
				cmcRank: Schema.optional(Schema.NullOr(Schema.Number)),
				quotes: Schema.Array(
					Schema.Struct({
						name: Schema.String,
						price: Schema.optional(Schema.NullOr(Schema.Number)),
						marketCap: Schema.optional(Schema.NullOr(Schema.Number)),
						percentChange1h: Change,
						percentChange24h: Change,
						percentChange7d: Change,
						percentChange30d: Change,
						percentChange60d: Change,
						percentChange90d: Change,
					}),
				),
			}),
		),
	}),
})

/** The same list as the website shows it. */
export const getWebListing = API.make(() => ({
	input: Schema.Struct({
		start: Schema.optional(Schema.Number.pipe(T.Query())),
		limit: Schema.optional(Schema.Number.pipe(T.Query())),
		sortBy: Schema.optional(Schema.String.pipe(T.Query())),
		sortType: Schema.optional(Schema.Literals(["asc", "desc"]).pipe(T.Query())),
		convert: Schema.Literal("USD").pipe(T.Query()),
		cryptoType: Schema.optional(Schema.String.pipe(T.Query())),
		tagType: Schema.optional(Schema.String.pipe(T.Query())),
		audited: Schema.optional(Schema.Boolean.pipe(T.Query())),
	}).pipe(T.Http({ method: "GET", uri: "/cryptocurrency/listing", code: 200 })),
	output: GetWebListingResponse,
	serviceErrors: API_ERRORS,
	protocol: webProtocol,
	retry: Retry,
}))
