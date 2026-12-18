import { CircleHelp } from "lucide-react"
import { useState } from "react"

import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip"

export function Tip({ text, title }: { text: string; title: string }) {
	const [open, setOpen] = useState(false)
	return (
		<Tooltip open={open} onOpenChange={setOpen}>
			<TooltipTrigger
				type="button"
				className="tip"
				aria-label={title}
				onClick={(event) => {
					event.preventDefault()
					setOpen(true)
				}}
			>
				<CircleHelp />
			</TooltipTrigger>
			<TooltipContent sideOffset={6} collisionPadding={14} className="max-w-64 text-sm">
				{text}
			</TooltipContent>
		</Tooltip>
	)
}
