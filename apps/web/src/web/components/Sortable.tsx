import { Accessibility, KeyboardSensor, PointerSensor } from "@dnd-kit/dom"
import { DragDropProvider } from "@dnd-kit/react"
import { isSortable } from "@dnd-kit/react/sortable"
import type { ReactNode } from "react"

const whole = PointerSensor.configure({ activatorElements: (source) => [source.element, source.handle] })
// A column header is all buttons, so a drag may start on them. A plain click still reaches the button.
const buttons = PointerSensor.configure({ preventActivation: () => false })
const sensors = {
	handle: [PointerSensor, KeyboardSensor],
	whole: [whole, KeyboardSensor],
	// Enter and Space on a header sort it. From the keyboard, columns move in Customize.
	buttons: [buttons],
}

/** Items inside call `useSortable`. `from` says what a pointer can drag an item by. */
export function Sortable({
	from,
	move,
	children,
}: {
	from: keyof typeof sensors
	move: (from: number, to: number) => void
	children: ReactNode
}) {
	return (
		<DragDropProvider
			sensors={sensors[from]}
			// Its instructions are about keys, which the headers do not have.
			plugins={(defaults) => (from === "buttons" ? defaults.filter((plugin) => plugin !== Accessibility) : defaults)}
			onDragEnd={({ canceled, operation: { source } }) => {
				if (!canceled && isSortable(source) && source.index !== source.initialIndex)
					move(source.initialIndex, source.index)
			}}
		>
			{children}
		</DragDropProvider>
	)
}
