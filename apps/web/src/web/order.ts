import { fields, type TableConfig } from "./tables/types.ts"

export type Locks = Record<string, number>

function withLocks(ids: string[], locks: Locks) {
	const pinned = new Map<number, string>()
	for (const [id, position] of Object.entries(locks).sort((a, b) => a[1] - b[1])) {
		if (!ids.includes(id)) continue
		let slot = Math.min(position, ids.length - 1)
		while (pinned.has(slot)) slot = slot === 0 ? ids.length - 1 : slot - 1
		pinned.set(slot, id)
	}
	const free = ids.filter((id) => !Object.hasOwn(locks, id))
	return ids.map((_, i) => pinned.get(i) ?? free.shift()!)
}

export function arrange(config: TableConfig, selected: string[], order: string[], locks: Locks, pro: boolean) {
	const canonical = [
		...new Set([
			...(pro ? ["mom"] : []),
			...config.columns.filter((c) => c.format === "percent").map((c) => c.id),
			"mom",
			...fields(config).map((c) => c.id),
			"rank",
		]),
	]
	const visible = canonical.filter((id) => selected.includes(id))
	const custom = [...new Set(order.filter((id) => visible.includes(id)))]
	for (const [i, id] of visible.entries()) if (!custom.includes(id)) custom.splice(i, 0, id)
	return withLocks(custom, locks)
}

export function moveColumn(columns: string[], locks: Locks, from: string, to: string) {
	const free = columns.filter((id) => !Object.hasOwn(locks, id))
	const start = free.indexOf(from)
	const end = free.indexOf(to)
	if (start < 0 || end < 0 || start === end) return columns
	free.splice(start, 1)
	free.splice(end, 0, from)
	return columns.map((id) => (Object.hasOwn(locks, id) ? id : free.shift()!))
}
