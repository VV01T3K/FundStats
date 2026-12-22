import * as ResponseValidation from "@distilled.cloud/core/response-validation"
import { assert, describe, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import type { HttpClientRequest } from "effect/http/HttpClientRequest"
import * as Layer from "effect/Layer"
import * as Redacted from "effect/Redacted"

import * as CoinGecko from "../src/CoinGecko.ts"
import * as CoinMarketCap from "../src/CoinMarketCap.ts"
import * as Mbank from "../src/Mbank.ts"
import { Retry } from "../src/retry.ts"

/** Answers each request with the next response and keeps what was sent. */
function upstream(...responses: Response[]) {
	const sent: { url: URL; headers: HttpClientRequest["headers"] }[] = []
	const client = HttpClient.make((request, url) => {
		sent.push({ url, headers: request.headers })
		return Effect.succeed(HttpClientResponse.fromWeb(request, responses.shift()!))
	})
	return { sent, layer: Layer.succeed(HttpClient.HttpClient, client) }
}
const key = Redacted.make("secret")
const once = Layer.succeed(Retry, { while: () => false })

describe("clients", () => {
	it.effect("sends the query and a key only when there is one, and returns the body as received", () =>
		Effect.gen(function* () {
			const body = [{ id: "bitcoin", extra: 1 }]
			const { sent, layer } = upstream(Response.json(body), Response.json(body))
			const call = CoinGecko.getCoinsMarkets({ vs_currency: "pln", per_page: 2 }).pipe(Effect.provide(layer))
			assert.deepStrictEqual(yield* call.pipe(Effect.provide(CoinGecko.credentials({}))), body as never)
			yield* call.pipe(Effect.provide(CoinGecko.credentials({ apiKey: key })))
			assert.strictEqual(sent[0]!.url.href, "https://api.coingecko.com/api/v3/coins/markets?vs_currency=pln&per_page=2")
			assert.isUndefined(sent[0]!.headers["x-cg-demo-api-key"])
			assert.strictEqual(sent[1]!.headers["x-cg-demo-api-key"], "secret")
		}),
	)
	it.effect("fails with an error typed by what went wrong", () =>
		Effect.gen(function* () {
			const { layer } = upstream(
				Response.json({ status: { error_message: "bad key" } }, { status: 401 }),
				new Response("slow down", { status: 429 }),
				new Response("teapot", { status: 418 }),
			)
			const call = CoinMarketCap.getListingsLatest({ convert: "USD" }).pipe(
				Effect.provide(Layer.mergeAll(layer, once, CoinMarketCap.credentials({ apiKey: key }))),
				Effect.flip,
			)
			assert.strictEqual((yield* call)._tag, "Unauthorized")
			assert.strictEqual((yield* call)._tag, "TooManyRequests")
			const other = yield* call
			assert.strictEqual(other._tag, "UnknownCoinMarketCapError")
			assert.deepInclude(other, { status: 418, body: "teapot" })
		}),
	)
	it.effect("checks a response against its schema where validation is on", () =>
		Effect.gen(function* () {
			const { layer } = upstream(Response.json([{ id: 1 }]))
			const error = yield* Mbank.getFunds({}).pipe(
				Effect.provide(Layer.merge(layer, ResponseValidation.strict)),
				Effect.flip,
			)
			assert.strictEqual(error._tag, "MbankParseError")
		}),
	)
	it.effect("retries what may pass, under the caller's policy", () =>
		Effect.gen(function* () {
			const { sent, layer } = upstream(
				...[500, 502, 503].map((status) => new Response("", { status })),
				Response.json([]),
			)
			const patient = Layer.succeed(Retry, {
				while: (error) => (error as { _tag: string })._tag !== "NotFound",
				backoff: { baseMs: 0, factor: 1, capMs: 0, maxRetries: 3 },
			})
			assert.deepStrictEqual(yield* Mbank.getFunds({}).pipe(Effect.provide(Layer.merge(layer, patient))), [])
			assert.lengthOf(sent, 4)
		}),
	)
})
