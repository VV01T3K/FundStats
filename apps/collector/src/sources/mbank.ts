import * as Mbank from "@fundstats/clients/Mbank"
import { metrics } from "@fundstats/shared/metrics"
import { SOURCES } from "@fundstats/shared/sources"

import { defineSource, request } from "./Source.ts"

const info = SOURCES.mbank

export const mbank = defineSource({
	info,
	fetch: request(info.id, Mbank.getFunds({})),
	payload: Mbank.GetFundsResponse,
	normalize: (funds) =>
		funds.map((fund) => ({
			externalId: String(fund.id),
			name: fund.shortName.trim(),
			symbol: fund.funId ?? null,
			category: fund.category.value.trim(),
			currency: fund.currency ?? info.currency,
			metadata: {
				longName: fund.longName ?? null,
				categoryKey: fund.category.key ?? null,
				riskScale: fund.risk?.scale ?? null,
				riskName: fund.risk?.name?.trim() ?? null,
				umbrella: fund.umbrella?.name ?? null,
			},
			asOf: fund.date,
			value: fund.value ?? null,
			metrics: metrics({
				change_1d: fund.yield1d,
				change_1m: fund.yield1m,
				change_3m: fund.yield3m,
				change_6m: fund.yield6m,
				change_1y: fund.yield12m,
				change_3y: fund.yield3y,
				change_5y: fund.yield5y,
				change_max: fund.yieldMax,
			}),
		})),
})
