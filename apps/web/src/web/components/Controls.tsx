import type { SnapshotRow } from "@fundstats/shared/api"
import { SOURCES } from "@fundstats/shared/sources"
import { Check, ChevronDown } from "lucide-react"
import { Popover } from "radix-ui"
import { type ReactNode, useState } from "react"

import { family, risk, riskLabel } from "../filters.ts"
import { formatCap } from "../format.ts"
import { labels as l } from "../labels.ts"
import { selected, type Facet, type ResolvedView, type TableSearch } from "../search.ts"
import type { TableConfig } from "../tables/types.ts"
import { usePage } from "./Order.tsx"

export interface Controls {
	config: TableConfig
	view: ResolvedView
	rows: readonly SnapshotRow[]
	update: (patch: TableSearch) => void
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

export function MarketFloor({ view, update }: Controls) {
	const floor = view.transforms.filter.floor ?? 0
	const items = [...new Set([0, 1e8, 1e9, 1e10, 1e11, floor])]
		.sort((a, b) => a - b)
		.map((n) => ({ value: String(n), label: n ? formatCap(n) : l.any }))
	const title = l.marketFloor + " (" + SOURCES[view.source].currency + ")"
	return (
		<div className="floor">
			<small>{title}</small>
			<Segments
				label={title}
				items={items}
				active={[String(floor)]}
				change={(id) => update({ floor: Number(id) || undefined })}
			/>
		</div>
	)
}

export function FacetList({ facet, config, view, rows, update }: Controls & { facet: Facet }) {
	const [query, setQuery] = useState("")
	const chosen = selected(view.transforms.filter[facet])
	const counts = new Map<string, number>()
	for (const row of rows) {
		const key = facet === "risk" ? risk(row) : facet === "family" ? family(row) : row.category
		if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
	}
	const label = (key: string) =>
		facet === "category"
			? (config.categories?.find((c) => c.value === key)?.label ?? key)
			: facet === "risk"
				? riskLabel(key)
				: key
	const order = Object.keys(l.riskLabels)
	const options = [...new Set([...counts.keys(), ...chosen])].sort((a, b) =>
		facet === "risk" ? order.indexOf(a) - order.indexOf(b) : label(a).localeCompare(label(b), "pl"),
	)
	const matches = options.filter((key) => label(key).toLowerCase().includes(query.toLowerCase().trim()))
	const { items, pager, setPage } = usePage(matches)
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
					onChange={(e) => {
						setQuery(e.target.value)
						setPage(0)
					}}
				/>
			) : null}
			<button type="button" aria-pressed={!chosen.length} onClick={() => update({ [facet]: undefined })}>
				{l.all}
				<small>{rows.length}</small>
			</button>
			{items.map((key) => (
				<label key={key}>
					<input type="checkbox" checked={chosen.includes(key)} onChange={() => toggle(key)} />
					{label(key)}
					<small>{counts.get(key) ?? 0}</small>
				</label>
			))}
			{pager}
			{!matches.length && <p>{l.noMatches}</p>}
		</div>
	)
}
export function FacetPicker(props: Controls & { facet: Facet }) {
	const choices = selected(props.view.transforms.filter[props.facet])
	const name = l[props.facet]
	return (
		<Popup
			label={name}
			trigger={
				<button type="button" className="control" data-active={choices.length > 0}>
					{name}
					{choices.length ? " · " + choices.length : ""}
					<ChevronDown />
				</button>
			}
		>
			<strong>{name}</strong>
			<FacetList {...props} />
		</Popup>
	)
}
