import { SOURCES } from "@fundstats/shared/sources"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Columns3, Search, X } from "lucide-react"
import { useState, useRef, useEffect } from "react"

import { searchQuery } from "../api.ts"
import { labels as l } from "../labels.ts"
import { selected } from "../search.ts"
import { sourceParams } from "../sources.ts"
import { Columns } from "./Columns.tsx"
import { Choice, type Controls, FacetPicker, MarketFloor, Popup, Segments, ThresholdSlider } from "./Controls.tsx"

function SearchField({ view, update, config }: Controls) {
	const input = useRef<HTMLInputElement>(null)
	const [open, setOpen] = useState(false)
	const placeholder = view.pro ? l.searchAll : config.categories ? l.fundSearch : l.coinSearch
	const q = view.transforms.filter.q ?? ""
	const { data } = useQuery({ ...searchQuery(q), enabled: open && q.trim().length >= 2 && q.length <= 100 })
	useEffect(() => {
		const focus = (event: KeyboardEvent) => {
			if (event.key === "/" && !event.metaKey && !event.ctrlKey && !(event.target instanceof HTMLInputElement)) {
				event.preventDefault()
				input.current?.focus()
			}
		}
		document.addEventListener("keydown", focus)
		return () => document.removeEventListener("keydown", focus)
	}, [])
	return (
		<div
			className="search"
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
			}}
			onKeyDown={(e) => {
				if (e.key === "Escape") setOpen(false)
				if (open && ["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) {
					const links = Array.from(e.currentTarget.querySelectorAll("a"))
					if (!links.length) return
					if (e.key === "Enter") {
						if (e.target === input.current) links[0]!.click()
						return
					}
					e.preventDefault()
					const index = links.findIndex((link) => link === e.target)
					const next = index + (e.key === "ArrowDown" ? 1 : -1)
					;(links[next] ?? input.current)?.focus()
				}
			}}
		>
			<Search aria-hidden="true" />
			<input
				ref={input}
				type="search"
				maxLength={63}
				placeholder={placeholder}
				aria-label={placeholder}
				value={q}
				onFocus={() => setOpen(true)}
				onChange={(e) => {
					setOpen(true)
					update({ q: e.target.value || undefined })
				}}
			/>
			{!q && <kbd>/</kbd>}
			{open && q.trim() && data?.hits.length ? (
				<div className="matches studio-pop">
					{data.hits.map((hit) => (
						<Link
							key={hit.source + hit.externalId}
							to="/$kind/$source/$externalId"
							params={{ ...sourceParams(hit.source), externalId: hit.externalId }}
							preload={false}
							search={hit.source === view.source ? true : {}}
						>
							<img src={SOURCES[hit.source].icon} alt="" width={18} />
							{hit.name}
							<small>{SOURCES[hit.source].name}</small>
						</Link>
					))}
				</div>
			) : null}
		</div>
	)
}

export function Toolbar({
	changePeriod,
	total,
	...props
}: Controls & { changePeriod: (id: string) => void; total: number }) {
	const { config, view, rows, update } = props
	const { filter, only, rules } = view.transforms
	const categories = selected(filter.category)
	const count = [
		filter.q,
		categories.length,
		selected(filter.risk).length,
		selected(filter.family).length,
		filter.floor,
		only,
	].filter(Boolean).length
	const kind = rules.period?.kind
	return (
		<>
			<div className="bar">
				<SearchField key={view.source} {...props} />
				{config.categories ? (
					<>
						<Segments
							label={l.category}
							items={[{ value: "all", label: l.all }, ...config.categories]}
							active={categories.length ? categories : ["all"]}
							change={(category) => update({ category: category === "all" ? undefined : [category] })}
						/>
						<FacetPicker {...props} facet="risk" />
					</>
				) : (
					<MarketFloor {...props} />
				)}
				<div className="table-actions">
					<Choice
						label={l.period}
						items={config.columns.filter((c) => c.format === "percent")}
						value={view.period}
						change={changePeriod}
					/>
					{view.pro && (
						<Popup
							label={l.columns}
							trigger={
								<button type="button" className="control">
									<Columns3 />
									{l.columns}
								</button>
							}
						>
							<Columns {...props} />
						</Popup>
					)}
				</div>
			</div>
			<div className="readout">
				{count > 0 && (
					<div className="active-filters">
						<span role="status">
							{total} {l.of} {rows.length} {l.results}
						</span>
						<button
							aria-label={l.clear}
							type="button"
							onClick={() =>
								update({
									category: undefined,
									risk: undefined,
									family: undefined,
									q: undefined,
									floor: undefined,
									only: undefined,
								})
							}
						>
							{count} {count === 1 ? l.filter : l.filterPlural}
							<X />
						</button>
					</div>
				)}
				{kind === "above" || kind === "move" || kind === "off" ? (
					<ThresholdSlider {...props} />
				) : (
					<strong>
						{kind && l.rules[kind]} {kind !== "scale" && rules.period?.value}
					</strong>
				)}
			</div>
		</>
	)
}
