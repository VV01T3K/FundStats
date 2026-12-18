import { ArrowDown, ArrowUp, ChevronDown, ListFilter } from "lucide-react"
import { Popover } from "radix-ui"

import { labels as l } from "../labels.ts"
import { selected } from "../search.ts"
import type { Field } from "../tables/types.ts"
import { type Controls, Popup, ThresholdSlider, FacetList, MarketFloor } from "./Controls.tsx"

export function ColumnMenu({
	column,
	sort,
	...props
}: Controls & { column: Field; sort: (id: string, desc: boolean) => void }) {
	const { view } = props
	const { id, header, format } = column
	const facet = id === "category" || id === "family" || id === "risk" ? id : null
	const count = facet ? selected(view.transforms.filter[facet]).length : 0
	const target = id === view.period ? "period" : id
	const canHighlight = format === "percent" || id === "mom"
	const rule = view.transforms.rules[target]
	const active =
		count > 0 || Boolean(id === "cap" && view.transforms.filter.floor) || Boolean(rule && rule.kind !== "off")
	const sorted = id === view.transforms.sort.id
	const text = format === "text" && id !== "asOf"
	const title = format === "percent" && id !== "max" ? id : header
	return (
		<Popup
			label={header}
			trigger={
				<button type="button" data-active={active} aria-label={header + " " + l.options}>
					{title}
					{sorted ? view.transforms.sort.desc ? <ArrowDown /> : <ArrowUp /> : active ? <ListFilter /> : <ChevronDown />}
					{count > 0 && <b>{count}</b>}
				</button>
			}
		>
			<strong>{header}</strong>
			{[false, true].map((desc) => (
				<Popover.Close asChild key={String(desc)}>
					<button
						type="button"
						aria-pressed={sorted && view.transforms.sort.desc === desc}
						onClick={() => sort(id, desc)}
					>
						{text ? (desc ? l.za : l.az) : desc ? l.high : l.low}
						{desc ? <ArrowDown /> : <ArrowUp />}
					</button>
				</Popover.Close>
			))}
			{facet && <FacetList {...props} facet={facet} />}
			{id === "cap" && <MarketFloor {...props} />}
			{canHighlight && <ThresholdSlider {...props} target={target} />}
		</Popup>
	)
}
