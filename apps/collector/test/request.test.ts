import { assert, describe, it } from "@effect/vitest"
import * as CoinGecko from "@fundstats/clients/CoinGecko"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import { HttpClient, HttpClientResponse } from "effect/http"
import * as Redacted from "effect/Redacted"
import { TestClock } from "effect/testing"

import { request } from "#/sources/Source.ts"

/** Asks CoinGecko with a key, answered by `responses` in turn, once every retry had its time. */
const ask = (...responses: Response[]) =>
	Effect.gen(function* () {
		let sent = 0
		const client = HttpClient.make((req) => Effect.sync(() => HttpClientResponse.fromWeb(req, responses[sent++]!)))
		const fiber = yield* request("coingecko", CoinGecko.getCoinsMarkets({ vs_currency: "pln" })).pipe(
			Effect.provide(CoinGecko.credentials({ apiKey: Redacted.make("secret-key") })),
			Effect.provideService(HttpClient.HttpClient, client),
			Effect.result,
			Effect.forkChild,
		)
		yield* TestClock.adjust("5 minutes")
		return { result: yield* Fiber.join(fiber), sent: () => sent }
	})
const broken = (status: number) =>
	new Response(new ReadableStream({ start: (c) => c.error(new Error("connection reset")) }), { status })

describe("requests", () => {
	it.effect("never repeats what the upstream wrote in an error", () =>
		Effect.gen(function* () {
			for (const status of [401, 418]) {
				const { result, sent } = yield* ask(Response.json({ message: "bad secret-key" }, { status }))
				assert(result._tag === "Failure")
				assert.strictEqual(result.failure.reason, "http")
				assert.notInclude(JSON.stringify(result.failure) + String(result.failure), "secret-key")
				assert.isUndefined(result.failure.cause)
				assert.strictEqual(sent(), 1)
			}
		}),
	)
	it.effect("retries a connection that breaks off while the body is read", () =>
		Effect.gen(function* () {
			const { result, sent } = yield* ask(broken(200), broken(503), Response.json([]))
			assert(result._tag === "Success")
			assert.deepStrictEqual(result.success, [])
			assert.strictEqual(sent(), 3)
		}),
	)
})
