/**
 * CoinPaprika API v1, the operations FundStats uses. The public API needs no key.
 * https://docs.coinpaprika.com/api-reference/tickers/get-tickers-for-all-active-coins
 */
import * as API from "@distilled.cloud/core/api"
import * as Category from "@distilled.cloud/core/category"
import { API_ERRORS } from "@distilled.cloud/core/errors"
import { RawResponseRoot, restProtocol, unknownErrorProps } from "@distilled.cloud/core/protocol-rest"
import * as SdkSchema from "@distilled.cloud/core/schema-lite-typed"
import * as T from "@distilled.cloud/core/trait"
import { UnknownErrorFields } from "@distilled.cloud/core/unknown-error"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"

import { Retry } from "./retry.ts"

/** A failure no other error describes. */
export class UnknownCoinPaprikaError extends SdkSchema.TaggedError<UnknownCoinPaprikaError>()(
	"UnknownCoinPaprikaError",
	UnknownErrorFields,
) {}

/** The response did not match its schema. Only raised where response validation is on. */
export class CoinPaprikaParseError extends SdkSchema.TaggedError<CoinPaprikaParseError>()("CoinPaprikaParseError", {
	body: SdkSchema.Unknown,
	cause: SdkSchema.Unknown,
}).pipe(Category.withParseError) {}

const protocol = restProtocol({
	credentials: Effect.succeed({}),
	baseUrl: () => "https://api.coinpaprika.com/v1",
	headers: () => ({ accept: "application/json" }),
	unknownError: (info) => new UnknownCoinPaprikaError(unknownErrorProps(info)),
	parseError: ({ body, cause }) => new CoinPaprikaParseError({ body, cause }),
})

const Change = Schema.optional(Schema.NullOr(Schema.Number))

export const GetTickersResponse = Schema.Array(
	Schema.Struct({
		id: Schema.String,
		name: Schema.String,
		symbol: Schema.String,
		rank: Schema.Number,
		last_updated: Schema.optional(Schema.NullOr(Schema.String)),
		quotes: Schema.Struct({
			PLN: Schema.Struct({
				price: Schema.NullOr(Schema.Number),
				market_cap: Schema.optional(Schema.NullOr(Schema.Number)),
				percent_change_1h: Change,
				percent_change_24h: Change,
				percent_change_7d: Change,
			}),
		}),
	}),
).pipe(RawResponseRoot())

/** Every active coin, best rank first. `quotes` lists the currencies to quote in; the schema covers PLN. */
export const getTickers = API.make(() => ({
	input: Schema.Struct({
		quotes: Schema.Literal("PLN").pipe(T.Query()),
	}).pipe(T.Http({ method: "GET", uri: "/tickers", code: 200 })),
	output: GetTickersResponse,
	serviceErrors: API_ERRORS,
	protocol,
	retry: Retry,
}))
