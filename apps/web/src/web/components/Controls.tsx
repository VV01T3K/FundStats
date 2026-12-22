import type { SnapshotRow } from "@fundstats/shared/api"
import { Check, ChevronDown } from "lucide-react"
import { Popover } from "radix-ui"
import { type ReactNode, useState } from "react"

import { family, risk, riskLabel } from "../filters.ts"
import { labels as l } from "../labels.ts"
import { selected, type ResolvedView, type TableSearch } from "../search.ts"
import type { TableConfig } from "../tables/types.ts"

export interface Controls {
	config: TableConfig
	view: ResolvedView
	rows: readonly SnapshotRow[]
	update: (patch: TableSearch) => void
	/** Takes the reader to one of the cards above Pro's table. */
	seek: (step: number | undefined) => void
}

export function Popup({
	trigger,
	children,
	label,
	onCloseAutoFocus,
}: {
	trigger: ReactNode
	children: ReactNode
	label: string
	onCloseAutoFocus?: (event: Event) => void
}) {
	return (
		<Popover.Root>
			<Popover.Trigger asChild>{trigger}</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					onCloseAutoFocus={onCloseAutoFocus}
					className="studio-pop"
					align="start"
					sideOffset={6}
					collisionPadding={10}
					aria-label={label}
				>
					{children}
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
export function Choice({
	label,
	items,
	value,
	change,
}: {
	label: string
	items: { id: string; header: string }[]
	value: string
	change: (id: string) => void
}) {
	return (
		<Popup
			label={label}
			trigger={
				<button
					type="button"
					className="control choice"
					aria-label={label + " · " + items.find((item) => item.id === value)?.header}
				>
					{items.find((item) => item.id === value)?.header}
					<ChevronDown />
				</button>
			}
		>
			<strong>{label}</strong>
			{items.map((item) => (
				<Popover.Close key={item.id} asChild>
					<button type="button" aria-pressed={value === item.id} onClick={() => change(item.id)}>
						{item.header}
						{value === item.id && <Check />}
					</button>
				</Popover.Close>
			))}
		</Popup>
	)
}

export function Segments({
	label,
	items,
	active,
	change,
}: {
	label: string
	items: readonly { value: string; label: string }[]
	active: string[]
	change: (id: string) => void
}) {
	return (
		<div role="group" aria-label={label} className="segments">
			{items.map((item) => (
				<button
					type="button"
					key={item.value}
					aria-pressed={active.includes(item.value)}
					onClick={() => change(item.value)}
				>
					{item.label}
				</button>
			))}
		</div>
	)
}

export function FacetList({ facet, view, rows, update }: Controls & { facet: "risk" | "family" }) {
	const [query, setQuery] = useState("")
	const chosen = selected(view.transforms.filter[facet])
	const counts = new Map<string, number>()
	for (const row of rows) {
		const key = facet === "risk" ? risk(row) : family(row)
		if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
	}
	const label = (key: string) => (facet === "risk" ? riskLabel(key) : key)
	const order = Object.keys(l.riskLabels)
	const options = [...new Set([...counts.keys(), ...chosen])].sort((a, b) =>
		facet === "risk" ? order.indexOf(a) - order.indexOf(b) : label(a).localeCompare(label(b), "pl"),
	)
	const matches = options.filter((key) => label(key).toLowerCase().includes(query.toLowerCase().trim()))
	function toggle(key: string) {
		const next = chosen.includes(key) ? chosen.filter((v) => v !== key) : [...chosen, key]
		update({ [facet]: next.length ? next : undefined })
	}
	return (
		<div className="facets">
			{facet === "family" || options.length >= 8 ? (
				<input
					type="search"
					aria-label={l.find}
					placeholder={l.find}
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
			) : null}
			<button type="button" aria-pressed={!chosen.length} onClick={() => update({ [facet]: undefined })}>
				{l.all}
				<small>{rows.length}</small>
			</button>
			<div className="panel-list">
				{matches.map((key) => (
					<label key={key}>
						<input type="checkbox" checked={chosen.includes(key)} onChange={() => toggle(key)} />
						{label(key)}
						<small>{counts.get(key) ?? 0}</small>
					</label>
				))}
			</div>
			{!matches.length && <p>{l.noMatches}</p>}
		</div>
	)
}
