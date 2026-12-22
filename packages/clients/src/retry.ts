import type { Policy } from "@distilled.cloud/core/retry"
import * as Context from "effect/Context"

/** The retry policy of every client here. Without one, distilled's default applies: two quick retries. */
export class Retry extends Context.Service<Retry, Policy>()("@fundstats/clients/retry") {}
