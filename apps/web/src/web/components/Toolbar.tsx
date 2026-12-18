import { SOURCES } from "@fundstats/shared/sources"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight, CalendarDays, Highlighter, Search, X } from "lucide-react"
import { useState, useRef, useEffect } from "react"

import { searchQuery } from "../api.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import { isFilter, isRank, selected } from "../search.ts"
import type { shortlist } from "../shortlist.ts"
import { sourceParams } from "../sources.ts"
import { Choice, type Controls, FacetPicker, MarketFloor, Segments } from "./Controls.tsx"
import { Shortlist, Slider } from "./Shortlist.tsx"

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
	stages,
	total,
	filteredCount,
	...props
}: Controls & {
	changePeriod: (id: string) => void
	total: number
	filteredCount: number
	stages: ReturnType<typeof shortlist>["stages"]
}) {
	const { config, view, rows, update } = props
	const { filter } = view.transforms
	const { setPreferred } = useMode()
	const categories = selected(filter.category)
	const count = [
		filter.q,
		categories.length,
		selected(filter.risk).length,
		selected(filter.family).length,
		filter.floor,
	].filter(Boolean).length
	const period = (
		<Choice
			label={l.period}
			items={config.columns.filter((c) => c.format === "percent")}
			value={view.period}
			change={changePeriod}
		/>
	)
	const stage = stages[0]
	const blocked = stages.find((s) => !s.count && (isRank(s.step.kind) || isFilter(s.step.kind)))
	const clearFilters = () =>
		update({ category: undefined, risk: undefined, family: undefined, q: undefined, floor: undefined })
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
						{view.pro && <FacetPicker {...props} facet="family" />}
					</>
				) : (
					<MarketFloor {...props} />
				)}
				{view.pro && <div className="table-actions">{period}</div>}
			</div>
			{count > 0 && filteredCount > 0 && (
				<div className="active-filters">
					<span role="status">
						{total} {l.of} {rows.length} {l.results}
					</span>
					<button aria-label={l.clear} type="button" onClick={clearFilters}>
						{count} {count === 1 ? l.filter : l.filterPlural}
						<X />
					</button>
				</div>
			)}
			{!total && (
				<div className="empty-results" role="status">
					{!rows.length ? (
						l.awaiting
					) : !filteredCount ? (
						<>
							{l.empty}
							<button type="button" className="link" onClick={clearFilters}>
								{l.clear}
							</button>
						</>
					) : blocked ? (
						<>
							{l.noHits} · {blocked.column.header}
							<button
								type="button"
								className="link"
								onClick={() => update({ steps: stages.filter((s) => s !== blocked).map((s) => s.step) })}
							>
								{l.dropStep} {stages.indexOf(blocked) + 1}
							</button>
						</>
					) : (
						<>
							{l.noHighlights}
							<button type="button" className="link" onClick={() => update({ only: undefined })}>
								{l.showUnmarked}
							</button>
						</>
					)}
				</div>
			)}
			{view.pro ? (
				<Shortlist stages={stages} {...props} />
			) : (
				stage && (
					<>
						<div className="quick">
							<div className="look">
								<strong>
									<CalendarDays />
									{l.look}
								</strong>
								{period}
							</div>
							<div className="movement">
								<div className="reading">
									<strong>
										<Highlighter />
										{l.moves}
									</strong>
									<b>{stage.step.value ? "±" + stage.step.value + "%" : l.off}</b>
									<small>
										{stage.count} {l.of} {stage.before} {l.marked}
									</small>
								</div>
								<Slider
									simple
									stage={stage}
									stops={config.stops}
									change={(n) => update({ threshold: n, only: n ? view.transforms.only || undefined : undefined })}
								/>
							</div>
						</div>
						<div className="step-up">
							<span>{l.intro}</span>
							<button
								type="button"
								onClick={() => {
									setPref("pro", true)
									setPreferred(true)
									update({
										mode: "pro",
										columns: undefined,
										sort: undefined,
										dir: undefined,
										only: undefined,
									})
								}}
							>
								{l.build}
								<ArrowRight />
							</button>
							<button type="button" className="dismiss" aria-label={l.dismiss} onClick={() => setPref("learned", true)}>
								<X />
							</button>
						</div>
					</>
				)
			)}
		</>
	)
}
