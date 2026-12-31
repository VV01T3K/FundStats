/**
 * CoinGecko API v3, the operations FundStats uses.
 * https://docs.coingecko.com/reference/coins-markets
 */
import * as API from "@distilled.cloud/core/api"
import * as Category from "@distilled.cloud/core/category"
import { API_ERRORS } from "@distilled.cloud/core/errors"
import { RawResponseRoot, restProtocol, unknownErrorProps } from "@distilled.cloud/core/protocol-rest"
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
	/** A demo key. The public API works without one, at a lower rate limit. */
	readonly apiKey?: Redacted.Redacted<string> | undefined
}

export class Credentials extends Context.Service<Credentials, Effect.Effect<Config>>()(
	"@fundstats/clients/CoinGecko/Credentials",
) {}

export const credentials = (config: Config) => Layer.succeed(Credentials, Effect.succeed(config))

/** A failure no other error describes. */
export class UnknownCoinGeckoError extends SdkSchema.TaggedError<UnknownCoinGeckoError>()(
	"UnknownCoinGeckoError",
	UnknownErrorFields,
) {}

/** The response did not match its schema. Only raised where response validation is on. */
export class CoinGeckoParseError extends SdkSchema.TaggedError<CoinGeckoParseError>()("CoinGeckoParseError", {
	body: SdkSchema.Unknown,
	cause: SdkSchema.Unknown,
}).pipe(Category.withParseError) {}

const protocol = restProtocol({
	credentials: Credentials,
	baseUrl: () => "https://api.coingecko.com/api/v3",
	headers: ({ apiKey }): Record<string, string> => ({
		accept: "application/json",
		...(apiKey && { "x-cg-demo-api-key": Redacted.value(apiKey) }),
	}),
	unknownError: (info) => new UnknownCoinGeckoError(unknownErrorProps(info)),
	parseError: ({ body, cause }) => new CoinGeckoParseError({ body, cause }),
})

const Change = Schema.optional(Schema.NullOr(Schema.Number))

export const GetCoinsMarketsResponse = Schema.Array(
	Schema.Struct({
		id: Schema.String,
		symbol: Schema.String,
		name: Schema.String,
		image: Schema.optional(Schema.NullOr(Schema.String)),
		current_price: Schema.NullOr(Schema.Number),
		market_cap: Schema.optional(Schema.NullOr(Schema.Number)),
		market_cap_rank: Schema.NullOr(Schema.Number),
		last_updated: Schema.optional(Schema.NullOr(Schema.String)),
		price_change_percentage_24h_in_currency: Change,
		price_change_percentage_7d_in_currency: Change,
		price_change_percentage_30d_in_currency: Change,
		price_change_percentage_200d_in_currency: Change,
		price_change_percentage_1y_in_currency: Change,
	}),
).pipe(RawResponseRoot())

/** Coins with their price, market cap and changes, one page at a time. */
export const getCoinsMarkets = API.make(() => ({
	input: Schema.Struct({
		vs_currency: Schema.String.pipe(T.Query()),
		order: Schema.optional(Schema.String.pipe(T.Query())),
		per_page: Schema.optional(Schema.Number.pipe(T.Query())),
		page: Schema.optional(Schema.Number.pipe(T.Query())),
		/** Periods separated by commas, such as `24h,7d`. */
		price_change_percentage: Schema.optional(Schema.String.pipe(T.Query())),
	}).pipe(T.Http({ method: "GET", uri: "/coins/markets", code: 200 })),
	output: GetCoinsMarketsResponse,
	serviceErrors: API_ERRORS,
	protocol,
	retry: Retry,
}))
