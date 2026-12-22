import { ArrowDownToLine, ArrowUpToLine, Undo2 } from "lucide-react"
import { useEffect, useState } from "react"

import { labels as l } from "../labels.ts"

function distance() {
	return document.documentElement.scrollHeight - window.innerHeight
}

export function TableJumps() {
	const [previous, setPrevious] = useState<number>()
	const [long, setLong] = useState(false)
	useEffect(() => {
		const measure = () => setLong(distance() > window.innerHeight / 2)
		const observer = new ResizeObserver(measure)
		observer.observe(document.body)
		window.addEventListener("resize", measure)
		return () => {
			observer.disconnect()
			window.removeEventListener("resize", measure)
		}
	}, [])
	function jump(bottom: boolean) {
		const length = distance()
		const top = bottom ? length : 0
		if (length <= 0 || Math.abs(window.scrollY - top) < 1) return
		setPrevious(window.scrollY / length)
		window.scrollTo(0, top)
	}

	// Hidden rather than left out: its own height would otherwise decide whether it shows.
	return (
		<div role="group" aria-label={l.jumps} className="table-jumps" style={{ visibility: long ? undefined : "hidden" }}>
			{previous !== undefined && (
				<button
					type="button"
					aria-label={l.goBack}
					title={l.goBack}
					onClick={() => {
						window.scrollTo(0, Math.round(previous * distance()))
						setPrevious(undefined)
					}}
				>
					<Undo2 />
				</button>
			)}
			<button type="button" aria-label={l.jumpTop} title={l.jumpTop} onClick={() => jump(false)}>
				<ArrowUpToLine />
			</button>
			<button type="button" aria-label={l.jumpBottom} title={l.jumpBottom} onClick={() => jump(true)}>
				<ArrowDownToLine />
			</button>
		</div>
	)
}
