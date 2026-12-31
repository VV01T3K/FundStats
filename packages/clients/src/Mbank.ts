/**
 * mBank's fund list, the feed behind its public fund quotes page. It has no key and no documentation.
 * https://www.mbank.pl/serwis-ekonomiczny/notowania-funduszy/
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
export class UnknownMbankError extends SdkSchema.TaggedError<UnknownMbankError>()(
	"UnknownMbankError",
	UnknownErrorFields,
) {}

/** The response did not match its schema. Only raised where response validation is on. */
export class MbankParseError extends SdkSchema.TaggedError<MbankParseError>()("MbankParseError", {
	body: SdkSchema.Unknown,
	cause: SdkSchema.Unknown,
}).pipe(Category.withParseError) {}

const protocol = restProtocol({
	credentials: Effect.succeed({}),
	baseUrl: () => "https://www.mbank.pl/api/sfi",
	headers: () => ({
		accept: "application/json, */*",
		referer: "https://www.mbank.pl/serwis-ekonomiczny/notowania-funduszy/",
	}),
	unknownError: (info) => new UnknownMbankError(unknownErrorProps(info)),
	parseError: ({ body, cause }) => new MbankParseError({ body, cause }),
})

/** A missing or null yield means the fund has no data for that period. */
const Yield = Schema.optional(Schema.NullOr(Schema.Number))

export const GetFundsResponse = Schema.Array(
	Schema.Struct({
		id: Schema.Union([Schema.String, Schema.Number]),
		funId: Schema.optional(Schema.NullOr(Schema.String)),
		shortName: Schema.String,
		longName: Schema.optional(Schema.NullOr(Schema.String)),
		currency: Schema.optional(Schema.NullOr(Schema.String)),
		category: Schema.Struct({ key: Schema.optional(Schema.String), value: Schema.String }),
		risk: Schema.optional(
			Schema.NullOr(Schema.Struct({ name: Schema.optional(Schema.String), scale: Schema.optional(Schema.Number) })),
		),
		umbrella: Schema.optional(
			Schema.NullOr(Schema.Struct({ id: Schema.optional(Schema.String), name: Schema.String })),
		),
		/** Valuation date, YYYY-MM-DD. */
		date: Schema.String,
		value: Yield,
		yield1d: Yield,
		yield1m: Yield,
		yield3m: Yield,
		yield6m: Yield,
		yield12m: Yield,
		yield3y: Yield,
		yield5y: Yield,
		yieldMax: Yield,
	}),
).pipe(RawResponseRoot())

/** Every fund on offer. The feed changes once per business day. */
export const getFunds = API.make(() => ({
	input: Schema.Struct({}).pipe(T.Http({ method: "GET", uri: "/funds.json", code: 200 })),
	output: GetFundsResponse,
	serviceErrors: API_ERRORS,
	protocol,
	retry: Retry,
}))
