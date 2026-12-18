import { SOURCES } from "@fundstats/shared/sources"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { Moon, Sun, PanelLeft, PanelTop } from "lucide-react"

import { Button } from "#/components/ui/button"

import { sourcesQuery } from "../api.ts"
import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { setPref } from "../prefs.ts"
import { sourceOrder, sourceParams } from "../sources.ts"

export function SourceNav() {
	const navigate = useNavigate()
	const { mode, setPreferred } = useMode()
	const { data } = useQuery(sourcesQuery())
	return (
		<header id="top">
			<div className="top">
				<Link to="/" className="brand">
					<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
						<path d="M2 5Q2 2 5 2H31L24 10H2zM2 13h20l-7 8H2zM2 24h10l-7 7H2z" />
					</svg>
					FundStats
				</Link>
				<nav aria-label={l.sources}>
					{sourceOrder.map((id) => {
						const status = data?.find((item) => item.id === id)
						return (
							<Link
								key={id}
								to="/$kind/$source"
								params={sourceParams(id)}
								activeOptions={{ includeSearch: false }}
								aria-label={SOURCES[id].name + " " + l.table}
							>
								<img src={SOURCES[id].icon} alt="" width={21} height={21} />
								{SOURCES[id].name}
								{status && (
									<i
										title={status.stale ? l.stale : l.updated}
										className={status.stale ? "status-dot stale" : "status-dot"}
									/>
								)}
							</Link>
						)
					})}
				</nav>
				<div className="mode segments" role="group" aria-label={l.mode}>
					{(["simple", "pro"] as const).map((value) => (
						<button
							type="button"
							key={value}
							aria-pressed={mode === value}
							onClick={() => {
								if (value === mode) return
								setPref("pro", value === "pro")
								setPreferred(value === "pro")
								navigate({
									to: ".",
									replace: true,
									resetScroll: false,
									search: (prev) => ({
										...prev,
										mode: value,
										columns: undefined,
										compact: undefined,
										spark: undefined,
										wide: undefined,
									}),
								})
							}}
						>
							{l[value]}
						</button>
					))}
				</div>
				<div className="preferences">
					<Button type="button" className="layout" variant="ghost" onClick={() => setPref("sidebar")}>
						<span className="to-side" title={l.sidebar}>
							<PanelLeft />
							<span>{l.sidebar}</span>
						</span>
						<span className="to-top" title={l.tabs}>
							<PanelTop />
							<span>{l.tabs}</span>
						</span>
					</Button>
					<Button variant="ghost" size="icon" type="button" className="theme" onClick={() => setPref("dark")}>
						<span className="dark:hidden">
							<Moon />
							<span className="theme-label">{l.dark}</span>
						</span>
						<span className="hidden dark:block">
							<Sun />
							<span className="theme-label">{l.light}</span>
						</span>
					</Button>
				</div>
			</div>
		</header>
	)
}
