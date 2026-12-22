import { MorphIcon as Morph, type MorphIconProps } from "morphicons/react"

/** An icon that turns into the next one when `icon` changes. Its icons come from `lucide`, as data. */
export function MorphIcon(props: Pick<MorphIconProps, "icon" | "label">) {
	return <Morph reducedMotion="user" {...props} />
}

/** Lucide's `arrow-up` and `arrow-down` drawn as one line, so the arrow turns as a whole. As two lines, the head would swing around a still stem. */
export const SortArrow = {
	up: "M12 19V5L5 12L12 5L19 12",
	down: "M12 5V19L19 12L12 19L5 12",
}
