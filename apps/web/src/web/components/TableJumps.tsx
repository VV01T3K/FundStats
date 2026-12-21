import { ArrowDownToLine, ArrowUpToLine, Undo2 } from "lucide-react"
import { useState } from "react"

import { labels as l } from "../labels.ts"

function distance() {
	return document.documentElement.scrollHeight - window.innerHeight
}

export function TableJumps() {
	const [previous, setPrevious] = useState<number>()
	function jump(bottom: boolean) {
		const length = distance()
		const top = bottom ? length : 0
		if (length <= 0 || Math.abs(window.scrollY - top) < 1) return
		setPrevious(window.scrollY / length)
		window.scrollTo(0, top)
	}

	return (
		<div className="table-jumps">
			{previous !== undefined && (
				<button
					type="button"
					onClick={() => {
						window.scrollTo(0, Math.round(previous * distance()))
						setPrevious(undefined)
					}}
				>
					<Undo2 /> {l.goBack}
				</button>
			)}
			<button type="button" aria-label={l.jumpTop} onClick={() => jump(false)}>
				<ArrowUpToLine /> {l.top}
			</button>
			<button type="button" aria-label={l.jumpBottom} onClick={() => jump(true)}>
				<ArrowDownToLine /> {l.bottom}
			</button>
		</div>
	)
}
