import { isSourceId, KIND_SEGMENT, SOURCES, type SourceId } from "@fundstats/shared/sources"
import { createFileRoute, notFound, Outlet } from "@tanstack/react-router"

import { latestQuery } from "#/web/api.ts"
import { useDataEvents } from "#/web/events.ts"
import { validateTableSearch } from "#/web/search.ts"

/** One table view per source: /funds/mbank, /crypto/coingecko, ... */
export const Route = createFileRoute("/$kind/$source")({
	validateSearch: validateTableSearch,
	params: {
		parse: (raw) => {
			const source = raw.source
			if (!isSourceId(source) || KIND_SEGMENT[SOURCES[source].kind] !== raw.kind) throw notFound()
			return { kind: raw.kind, source: source as SourceId }
		},
		stringify: (params) => params,
	},
	loader: async ({ context, params }) => {
		await context.queryClient.ensureQueryData(latestQuery(params.source))
	},
	head: ({ params }) => ({ meta: [{ title: `${SOURCES[params.source].name} · FundStats` }] }),
	component: SourceLayout,
})
function SourceLayout() {
	useDataEvents()
	return <Outlet />
}
