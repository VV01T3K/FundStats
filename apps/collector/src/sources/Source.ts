import { isTransientError } from "@distilled.cloud/core/category"
import { serverRetryHintCapLayer } from "@distilled.cloud/core/retry"
import { Retry } from "@fundstats/clients/retry"
import type { NormalizedRow } from "@fundstats/db/RunStore"
import type { SourceInfo } from "@fundstats/shared/sources"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import { HttpClient, HttpClientError, HttpClientRequest } from "effect/http"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"

import type { CollectorConfig } from "../config.ts"

export class SourceError extends Schema.TaggedError<SourceError>()("SourceError", {
	source: Schema.String,
	reason: Schema.Literals(["http", "timeout", "decode", "upstream"]),
	message: Schema.String,
	cause: Schema.optional(Schema.Defect()),
}) {}

/**
 * A data source; README "Add a source" lists the files to touch. The collector decodes what `fetch`
 * returns with `payload` and calls `normalize`; a response it rejects fails the run and is stored as
 * the raw payload, so a changed upstream shape can be inspected and replayed.
 */
export interface Source<Payload = unknown> {
	readonly info: SourceInfo
	/** Calls the upstream and returns its JSON as received (possibly trimmed), undecoded. */
	readonly fetch: Effect.Effect<unknown, SourceError, HttpClient.HttpClient | CollectorConfig>
	/** Decodes what `fetch` returned. */
	readonly payload: Schema.Codec<Payload, unknown, never, never>
	/** Pure: no I/O, no clock. Tested against saved fixture payloads. */
	readonly normalize: (payload: Payload) => ReadonlyArray<NormalizedRow>
	/** `payload`'s decoder, compiled once by `defineSource`. */
	readonly decode: (raw: unknown) => Effect.Effect<Payload, SourceError>
}

// `any`: the registry holds sources with different payload types.
export type AnySource = Source<any>

export const defineSource = <Payload>(definition: Omit<Source<Payload>, "decode">): Source<Payload> => {
	const decodeUnknown = Schema.decodeUnknownEffect(definition.payload)
	return {
		...definition,
		decode: (raw) =>
			decodeUnknown(raw).pipe(
				Effect.mapError(
					(cause) =>
						new SourceError({
							source: definition.info.id,
							reason: "decode",
							message: `Unexpected payload shape: ${cause.message}`,
							cause,
						}),
				),
			),
	}
}

/** Budget of one attempt: the request and reading the whole body. */
const REQUEST_TIMEOUT = "30 seconds"

const USER_AGENT = "FundStats/2.0"

/** A stalled upstream cannot hold a run: each request gets REQUEST_TIMEOUT, its body included. */
const boundedAttempts = Layer.effect(
	HttpClient.HttpClient,
	Effect.map(HttpClient.HttpClient, (client) =>
		client.pipe(
			HttpClient.mapRequest(HttpClientRequest.setHeader("user-agent", USER_AGENT)),
			// Read the body inside the attempt; the response caches it for the client. A connection that breaks
			// off here is as worth a retry as one that never opened.
			HttpClient.transformResponse(
				Effect.tap((response) =>
					response.text.pipe(
						Effect.mapError(
							(cause) =>
								new HttpClientError.HttpClientError({
									reason: new HttpClientError.TransportError({ request: response.request, cause }),
								}),
						),
					),
				),
			),
			HttpClient.timeout(REQUEST_TIMEOUT),
		),
	),
)

const RETRIES = 3

/** Waits 1s, 2s, 4s (+ jitter), or as long as the upstream's Retry-After says. FETCH_TIMEOUT bounds the whole fetch. */
const retries = Layer.merge(
	Layer.succeed(Retry, {
		while: isTransientError,
		backoff: { baseMs: 1000, factor: 2, capMs: 4000, maxRetries: RETRIES, jitterMs: 500, serverHint: true },
	}),
	serverRetryHintCapLayer(Number.MAX_SAFE_INTEGER),
)

/** Runs a call of a `@fundstats/clients` operation with the collector's timeout, retries and error. */
export const request = <A, E extends { readonly _tag: string }, R>(source: string, call: Effect.Effect<A, E, R>) =>
	call.pipe(
		Effect.provide(Layer.merge(boundedAttempts, retries)),
		Effect.mapError((cause) => {
			// The upstream wrote the other errors' messages and could repeat a key in one, so only their name is kept.
			if (!HttpClientError.isHttpClientError(cause))
				return new SourceError({ source, reason: "http", message: `Upstream request failed: ${cause._tag}` })
			if (cause.reason._tag === "TransportError" && Cause.isTimeoutError(cause.reason.cause)) {
				return new SourceError({
					source,
					reason: "timeout",
					message: `Request timed out after ${REQUEST_TIMEOUT} (${RETRIES + 1} attempts)`,
					cause,
				})
			}
			return new SourceError({ source, reason: "http", message: cause.message, cause })
		}),
	)
