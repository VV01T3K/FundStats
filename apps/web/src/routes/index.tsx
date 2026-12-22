import { createFileRoute, redirect } from "@tanstack/react-router"

import { loadMode } from "#/web/mode.ts"
import { sourceParams } from "#/web/sources.ts"

export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const { tabs } = await loadMode()
		throw redirect({ to: "/$kind/$source", params: sourceParams(tabs.find((tab) => tab.visible)!.id) })
	},
})
