import { fields, type TableConfig } from "./tables/types.ts"

export type Locks = Record<string, number>

function withLocks(ids: string[], locks: Locks) {
	const pinned = new Map<number, string>()
	const visible = Object.entries(locks)
		.filter(([id]) => ids.includes(id))
		.sort((a, b) => a[1] - b[1])
	let next = 0
	for (const [index, [id, position]] of visible.entries()) {
		const remaining = visible.length - index
		const slot = Math.max(next, Math.min(position, ids.length - remaining))
		pinned.set(slot, id)
		next = slot + 1
	}
	const free = ids.filter((id) => !Object.hasOwn(locks, id))
	return ids.map((_, i) => pinned.get(i) ?? free.shift()!)
}

/** `main` leads the default order: the return period in Simple, momentum in Pro. */
export function arrange(config: TableConfig, selected: string[], order: string[], locks: Locks, main: string) {
	const canonical = [
		...new Set([
			main,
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

export function moveColumn<Id extends string>(columns: Id[], locks: Locks, from: string, to: string) {
	const free = columns.filter((id) => !Object.hasOwn(locks, id))
	const start = free.findIndex((id) => id === from)
	const end = free.findIndex((id) => id === to)
	if (start < 0 || end < 0 || start === end) return columns
	free.splice(end, 0, ...free.splice(start, 1))
	return columns.map((id) => (Object.hasOwn(locks, id) ? id : free.shift()!))
}
