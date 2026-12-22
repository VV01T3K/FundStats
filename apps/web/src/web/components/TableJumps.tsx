import { ArrowDownToLine, ArrowUpToLine, Undo2 } from "lucide-react"
import { type RefObject, useEffect, useState } from "react"

import { labels as l } from "../labels.ts"
import { Settings, type SettingsProps } from "./Settings.tsx"

function distance() {
	return document.documentElement.scrollHeight - window.innerHeight
}

export function TableJumps({ actions, ...settings }: SettingsProps & { actions: RefObject<HTMLElement | null> }) {
	const [away, setAway] = useState(false)
	const [open, setOpen] = useState(false)
	useEffect(() => {
		const observer = new IntersectionObserver(([entry]) => setAway(!entry!.isIntersecting))
		observer.observe(actions.current!)
		return () => observer.disconnect()
	}, [actions])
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

	function toggle(next: boolean) {
		setOpen(next)
		// Back at the top this copy goes away on closing, so focus moves to the button that stays.
		if (!next && !away) actions.current!.querySelector<HTMLElement>(".customize")!.focus()
	}
	// Customize takes over once its own button has scrolled away, and stays while it is open.
	const customize = away || open
	if (!long && !customize) return null
	return (
		<div role="group" aria-label={l.jumps} className="table-jumps">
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
			{customize && <Settings {...settings} pinned onOpenChange={toggle} />}
			<button type="button" aria-label={l.jumpTop} title={l.jumpTop} onClick={() => jump(false)}>
				<ArrowUpToLine />
			</button>
			<button type="button" aria-label={l.jumpBottom} title={l.jumpBottom} onClick={() => jump(true)}>
				<ArrowDownToLine />
			</button>
		</div>
	)
}
