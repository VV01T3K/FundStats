import { defaultStringifySearch, useNavigate } from "@tanstack/react-router"
import { Download, FileDown, FileUp, Link2, FileSpreadsheet } from "lucide-react"
import { useRef, useState } from "react"

import { readConfiguration, type Configuration } from "../configuration.ts"
import { labels as l } from "../labels.ts"
import type { ResolvedView, TableSearch } from "../search.ts"
import { sourceParams } from "../sources.ts"
import { Popup } from "./Controls.tsx"

function download(file: Blob, name: string) {
	const url = URL.createObjectURL(file)
	const anchor = document.createElement("a")
	anchor.href = url
	anchor.download = name
	anchor.click()
	URL.revokeObjectURL(url)
}

interface Props {
	getCsv: () => string
	view: ResolvedView
	search: TableSearch
	snapshot: () => Configuration
	restore: (config: Configuration) => void
}

export function ExportMenu({ getCsv, view, search, snapshot, restore }: Props) {
	const navigate = useNavigate()
	const file = useRef<HTMLInputElement>(null)
	const [status, setStatus] = useState("")
	const [pending, setPending] = useState<ReturnType<typeof readConfiguration>>()
	function shareLink() {
		const [step] = view.transforms.steps
		const url = new URL(window.location.href)
		url.search = defaultStringifySearch({
			...search,
			mode: view.pro ? "pro" : "simple",
			period: view.period,
			columns: view.output.columns.join(","),
			steps: view.pro ? view.transforms.steps : search.steps,
			threshold: !view.pro && step?.kind === "move" ? step.value : undefined,
		})
		return url.href
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(shareLink())
			setStatus(l.copied)
		} catch {
			setStatus(l.copy)
		}
	}
	async function load(selected: File) {
		setStatus("")
		try {
			const config = readConfiguration(JSON.parse(await selected.text()))
			if (config) setPending(config)
			else setStatus(l.invalidConfig)
		} catch {
			setStatus(l.invalidConfig)
		}
	}
	return (
		<Popup
			label={l.export}
			onCloseAutoFocus={() => {
				setStatus("")
				setPending(undefined)
			}}
			trigger={
				<button type="button" className="control export" aria-label={l.export}>
					<Download />
					<span>{l.export}</span>
				</button>
			}
		>
			{pending ? (
				<div className="restore">
					{pending.dropped && <p role="status">{l.skippedSettings}</p>}
					<p>{l.replaceConfig}</p>
					<div className="between">
						<button type="button" className="link" onClick={() => setPending(undefined)}>
							{l.cancel}
						</button>
						<button
							type="button"
							className="primary control"
							onClick={() => {
								restore(pending.config)
								navigate({
									to: "/$kind/$source",
									params: sourceParams(pending.config.source),
									search: { mode: pending.config.mode },
									replace: true,
								})
								setPending(undefined)
								setStatus(l.imported)
							}}
						>
							{l.restore}
						</button>
					</div>
				</div>
			) : (
				<>
					<button type="button" onClick={copy}>
						{l.share}
						<Link2 />
					</button>
					<button
						type="button"
						onClick={() =>
							download(new Blob(["\uFEFF", getCsv()], { type: "text/csv;charset=utf-8" }), view.source + ".csv")
						}
					>
						{l.csv}
						<FileSpreadsheet />
					</button>
					<hr />
					<button
						type="button"
						onClick={() =>
							download(new Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json" }), "fundstats.json")
						}
					>
						{l.exportConfig}
						<FileDown />
					</button>
					<button type="button" onClick={() => file.current?.click()}>
						{l.importConfig}
						<FileUp />
					</button>
					<input
						hidden
						ref={file}
						type="file"
						accept=".json,application/json"
						onChange={(e) => {
							const selected = e.target.files?.[0]
							e.target.value = ""
							if (selected) void load(selected)
						}}
					/>
					{status && <p role="status">{status}</p>}
					{status === l.copy && <input readOnly value={shareLink()} onFocus={(e) => e.target.select()} />}
				</>
			)}
		</Popup>
	)
}
