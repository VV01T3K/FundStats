import { createFileRoute, redirect } from "@tanstack/react-router"

import { sourceOrder, sourceParams } from "#/web/sources.ts"

export const Route = createFileRoute("/")({
	beforeLoad: () => {
		throw redirect({ to: "/$kind/$source", params: sourceParams(sourceOrder[0]!) })
	},
})
