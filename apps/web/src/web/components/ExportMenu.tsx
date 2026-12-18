import { Download, Link2, FileSpreadsheet } from "lucide-react"
import { useState } from "react"

import { labels as l } from "../labels.ts"
import type { ResolvedView } from "../search.ts"

export function ExportMenu({ getCsv, view }: { getCsv: () => string; view: ResolvedView }) {
	const { source, output } = view
	function shareLink() {
		const url = new URL(window.location.href)
		url.searchParams.set("mode", view.pro ? "pro" : "simple")
		url.searchParams.set("columns", output.columns.join(","))
		url.searchParams.set("period", view.period)
		if (view.pro) url.searchParams.set("steps", JSON.stringify(view.transforms.steps))
		else {
			url.searchParams.delete("steps")
			url.searchParams.set("threshold", String(view.transforms.steps[0]!.value))
		}
		url.searchParams.delete("rules")
		return url.href
	}
	const [status, setStatus] = useState("")
	async function copy() {
		try {
			await navigator.clipboard.writeText(shareLink())
			setStatus(l.copied)
		} catch {
			setStatus(l.copy)
		}
	}
	function download() {
		const url = URL.createObjectURL(new Blob(["\uFEFF", getCsv()], { type: "text/csv;charset=utf-8" }))
		const anchor = document.createElement("a")
		anchor.href = url
		anchor.download = source + ".csv"
		anchor.click()
		URL.revokeObjectURL(url)
	}
	return (
		<details
			className="export"
			onToggle={() => setStatus("")}
			onKeyDown={(e) => {
				if (e.key === "Escape") e.currentTarget.open = false
			}}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
			}}
		>
			<summary className="control" aria-label={l.export}>
				<Download />
				<span>{l.export}</span>
			</summary>
			<div>
				<button type="button" onClick={copy}>
					<Link2 />
					{l.share}
				</button>
				<button type="button" onClick={download}>
					<FileSpreadsheet />
					{l.csv}
				</button>
				{status && <p role="status">{status}</p>}
				{status === l.copy && <input readOnly value={shareLink()} onFocus={(e) => e.target.select()} />}
			</div>
		</details>
	)
}
