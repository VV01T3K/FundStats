import { isSourceId, type SourceId } from "@fundstats/shared/sources"

import { sourceOrder } from "./sources.ts"

/** One entry of the main navigation, in the reader's order. */
export interface Tab {
	id: SourceId
	visible: boolean
}

/** Saved as ids, with "-" before a hidden one. A provider added later isn't in the list and shows at the end. */
export function readTabs(saved: readonly string[]): Tab[] {
	const tabs = new Map<SourceId, Tab>()
	for (const entry of saved) {
		const visible = !entry.startsWith("-")
		const id = visible ? entry : entry.slice(1)
		if (isSourceId(id) && !tabs.has(id)) tabs.set(id, { id, visible })
	}
	for (const id of sourceOrder) if (!tabs.has(id)) tabs.set(id, { id, visible: true })
	const all = [...tabs.values()]
	// The only visible provider may have been retired.
	return all.some((tab) => tab.visible) ? all : all.map((tab) => ({ ...tab, visible: true }))
}

export const writeTabs = (tabs: readonly Tab[]) => tabs.map((tab) => (tab.visible ? "" : "-") + tab.id)
