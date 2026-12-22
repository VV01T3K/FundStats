import { SOURCES } from "@fundstats/shared/sources"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight, CalendarDays, Highlighter, Search, X } from "lucide-react"
import { useState, useRef, useEffect } from "react"

import { searchQuery } from "../api.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import type { Stage } from "../rules.ts"
import { selected, type TableSearch } from "../search.ts"
import { sourceParams } from "../sources.ts"
import { ActiveFilters } from "./ActiveFilters.tsx"
import { Choice, type Controls, Segments } from "./Controls.tsx"
import { Rules } from "./Rules.tsx"
import { Threshold } from "./Threshold.tsx"
import { Tip } from "./Tip.tsx"

function SearchField({ view, update, config }: Controls) {
	const input = useRef<HTMLInputElement>(null)
	const [open, setOpen] = useState(false)
	const placeholder = view.pro ? l.searchAll : config.categories ? l.fundSearch : l.coinSearch
	const q = view.transforms.filter.q ?? ""
	const { tabs } = useMode().preferred
	const sources = tabs.filter((tab) => tab.visible || tab.id === view.source).map((tab) => tab.id)
	const { data } = useQuery({ ...searchQuery(q, sources), enabled: open && q.trim().length >= 2 && q.length <= 100 })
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
	preview,
	stages,
	sought,
	...props
}: Controls & {
	changePeriod: (id: string) => void
	preview: (patch?: TableSearch) => void
	stages: Stage[]
	sought: number | undefined
}) {
	const { config, view, update } = props
	const { filter } = view.transforms
	const { changeMode } = useMode()
	const categories = selected(filter.category)
	const stage = stages[0]
	const [unlocked, unlock] = useState(false)
	const highlight = (threshold: number): TableSearch => ({
		threshold,
		only: threshold ? view.transforms.only || undefined : undefined,
	})
	return (
		<>
			<div className="bar">
				<SearchField key={view.source} {...props} />
				{config.categories && (
					<Segments
						label={l.category}
						items={[{ value: "all", label: l.all }, ...config.categories]}
						active={categories.length ? categories : ["all"]}
						change={(category) => update({ category: category === "all" ? undefined : [category] })}
					/>
				)}
			</div>
			<ActiveFilters {...props} />
			{view.pro ? (
				<Rules stages={stages} preview={preview} sought={sought} {...props} />
			) : (
				stage?.step.kind === "move" && (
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
								<Threshold
									bins={false}
									stage={stage}
									values={[stage.step.value]}
									points={config.stops}
									label={
										<strong>
											<Highlighter />
											{l.moves}
										</strong>
									}
									name={l.moves}
									note={`${stage.count} ${l.of} ${stage.before} ${l.marked}`}
									revision={JSON.stringify(view.transforms.steps)}
									unlocked={unlocked}
									unlock={unlock}
									change={([n]) => update(highlight(n!))}
									preview={(values) => preview(values && highlight(values[0]!))}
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
		</>
	)
}
