import { SOURCES } from "@fundstats/shared/sources"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight, CalendarDays, Highlighter, Search, X } from "lucide-react"
import { useState, useRef, useEffect } from "react"

import { searchQuery } from "../api.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import { isFilter, isRank, selected, type TableSearch } from "../search.ts"
import type { shortlist } from "../shortlist.ts"
import { sourceParams } from "../sources.ts"
import { ActiveFilters } from "./ActiveFilters.tsx"
import { Choice, type Controls, FacetPicker, MarketFloor, Segments } from "./Controls.tsx"
import { Shortlist, Slider } from "./Shortlist.tsx"
import { Tip } from "./Tip.tsx"

function SearchField({ view, update, config }: Controls) {
	const input = useRef<HTMLInputElement>(null)
	const [open, setOpen] = useState(false)
	const placeholder = view.pro ? l.searchAll : config.categories ? l.fundSearch : l.coinSearch
	const q = view.transforms.filter.q ?? ""
	const { data } = useQuery({ ...searchQuery(q), enabled: open && q.trim().length >= 2 && q.length <= 100 })
	const { tabs } = useMode().preferred
	const hits = data?.hits.filter(
		(hit) => hit.source === view.source || tabs.some((tab) => tab.id === hit.source && tab.visible),
	)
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
			{open && q.trim() && hits?.length ? (
				<div className="matches studio-pop">
					{hits.map((hit) => (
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
	preview,
	stages,
	total,
	filteredCount,
	...props
}: Controls & {
	changePeriod: (id: string) => void
	preview: (patch?: TableSearch) => void
	total: number
	filteredCount: number
	stages: ReturnType<typeof shortlist>["stages"]
}) {
	const { config, view, rows, update } = props
	const { filter } = view.transforms
	const { changeMode } = useMode()
	const categories = selected(filter.category)
	const stage = stages[0]
	const blocked = stages.find((s) => !s.count && (isRank(s.step.kind) || isFilter(s.step.kind)))
	const highlight = (threshold: number): TableSearch => ({
		threshold,
		only: threshold ? view.transforms.only || undefined : undefined,
	})
	const clearFilters = () =>
		update({
			category: undefined,
			risk: undefined,
			family: undefined,
			q: undefined,
			floor: undefined,
			ranges: undefined,
			date: undefined,
			symbol: undefined,
		})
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
						{!view.output.columns.includes("risk") && <FacetPicker {...props} facet="risk" />}
					</>
				) : (
					!view.pro && <MarketFloor {...props} />
				)}
			</div>
			<ActiveFilters total={total} clearFilters={clearFilters} {...props} />
			{view.pro ? (
				<Shortlist stages={stages} preview={preview} {...props} />
			) : (
				stage && (
					<>
						<div className="quick">
							<div className="look">
								<strong>
									<CalendarDays />
									{l.look}
									<Tip title={l.look} text={l.lookHelp} />
								</strong>
								<Choice
									label={l.look}
									items={config.columns.filter((c) => c.format === "percent")}
									value={view.period}
									change={changePeriod}
								/>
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
									change={(n) => update(highlight(n))}
									revision={JSON.stringify(view.transforms.steps)}
									preview={(n) => preview(n === undefined ? undefined : highlight(n))}
								/>
							</div>
						</div>
						<div className="step-up">
							<span>{l.intro}</span>
							<button type="button" onClick={() => changeMode("pro")}>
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
								onClick={() => update({ steps: view.transforms.steps.filter((_, i) => stages[i] !== blocked) })}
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
		</>
	)
}
